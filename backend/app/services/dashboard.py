from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.attendance import AttendanceRecord, AttendanceStatus
from app.models.borrow import BorrowRecord, BorrowType
from app.models.member import Member
from app.schemas.dashboard import (
    DashboardKpiOut,
    DashboardOut,
    NamedCountOut,
    StatusSliceOut,
    WeeklyAttendancePointOut,
)
from app.services.attendance import LOCAL_TZ, current_week_dates, parse_day_bounds
from app.services.borrows import rank_borrows

DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _pct_change(current: int, previous: int) -> str:
    if previous == 0:
        return "—" if current == 0 else "+100% vs last week"
    change = round(((current - previous) / previous) * 100)
    sign = "+" if change >= 0 else ""
    return f"{sign}{change}% vs last week"


def _count_members_created(
    db: Session, *, from_date: date, to_date: date
) -> int:
    start, end = parse_day_bounds(from_date, to_date)
    assert start is not None and end is not None
    return int(
        db.scalar(
            select(func.count())
            .select_from(Member)
            .where(Member.created_at >= start, Member.created_at < end)
        )
        or 0
    )


def _count_borrow_events(
    db: Session,
    *,
    from_date: date,
    to_date: date,
    borrow_type: BorrowType,
) -> int:
    start, end = parse_day_bounds(from_date, to_date)
    assert start is not None and end is not None
    return int(
        db.scalar(
            select(func.count())
            .select_from(BorrowRecord)
            .where(
                BorrowRecord.scanned_at >= start,
                BorrowRecord.scanned_at < end,
                BorrowRecord.type == borrow_type,
            )
        )
        or 0
    )


def _active_attendance_days(
    db: Session, *, from_date: date, to_date: date
) -> int:
    start, end = parse_day_bounds(from_date, to_date)
    assert start is not None and end is not None
    rows = db.scalars(
        select(AttendanceRecord.scanned_at).where(
            AttendanceRecord.scanned_at >= start,
            AttendanceRecord.scanned_at < end,
        )
    ).all()
    days = {
        scanned_at.astimezone(LOCAL_TZ).date()
        for scanned_at in rows
    }
    return len(days)


def _prior_range(from_date: date, to_date: date) -> tuple[date, date]:
    span_days = (to_date - from_date).days + 1
    prior_to = from_date - timedelta(days=1)
    prior_from = prior_to - timedelta(days=span_days - 1)
    return prior_from, prior_to


def _day_label(day: date, *, use_weekday: bool) -> str:
    if use_weekday:
        return DAY_LABELS[day.weekday()]
    return f"{day.strftime('%b')} {day.day}"


def _build_kpis(
    db: Session, *, from_date: date, to_date: date
) -> list[DashboardKpiOut]:
    prior_from, prior_to = _prior_range(from_date, to_date)

    active_members = int(
        db.scalar(
            select(func.count())
            .select_from(Member)
            .where(Member.is_active.is_(True))
        )
        or 0
    )
    created_range = _count_members_created(
        db, from_date=from_date, to_date=to_date
    )
    created_prior = _count_members_created(
        db, from_date=prior_from, to_date=prior_to
    )

    active_days = _active_attendance_days(
        db, from_date=from_date, to_date=to_date
    )
    active_days_prior = _active_attendance_days(
        db, from_date=prior_from, to_date=prior_to
    )
    active_days_delta = active_days - active_days_prior
    active_days_delta_str = (
        f"+{active_days_delta} vs prior"
        if active_days_delta >= 0
        else f"{active_days_delta} vs prior"
    )

    borrows = _count_borrow_events(
        db,
        from_date=from_date,
        to_date=to_date,
        borrow_type=BorrowType.borrow,
    )
    borrows_prior = _count_borrow_events(
        db,
        from_date=prior_from,
        to_date=prior_to,
        borrow_type=BorrowType.borrow,
    )
    returns = _count_borrow_events(
        db,
        from_date=from_date,
        to_date=to_date,
        borrow_type=BorrowType.return_,
    )
    return_rate = (
        0 if borrows == 0 else round((returns / borrows) * 100)
    )

    return [
        DashboardKpiOut(
            key="members",
            label="Members",
            value=active_members,
            delta=_pct_change(created_range, created_prior),
        ),
        DashboardKpiOut(
            key="active_days",
            label="Active days",
            value=active_days,
            delta=active_days_delta_str,
        ),
        DashboardKpiOut(
            key="borrows",
            label="Borrows",
            value=borrows,
            delta=_pct_change(borrows, borrows_prior),
        ),
        DashboardKpiOut(
            key="returns",
            label="Returns",
            value=returns,
            delta=f"{return_rate}% return rate",
        ),
    ]


def _attendance_series(
    db: Session, *, from_date: date, to_date: date, today: date
) -> list[WeeklyAttendancePointOut]:
    start, end = parse_day_bounds(from_date, to_date)
    assert start is not None and end is not None

    span_days = (to_date - from_date).days + 1
    # Cap chart points to keep the series readable.
    if span_days > 62:
        from_date = to_date - timedelta(days=61)
        span_days = 62
        start, end = parse_day_bounds(from_date, to_date)
        assert start is not None and end is not None

    use_weekday = span_days == 7 and from_date.weekday() == 0

    rows = db.execute(
        select(
            AttendanceRecord.scanned_at,
            AttendanceRecord.status,
        ).where(
            AttendanceRecord.scanned_at >= start,
            AttendanceRecord.scanned_at < end,
        )
    ).all()

    by_day: dict[date, dict[str, int]] = {
        from_date + timedelta(days=offset): {"present": 0, "late": 0}
        for offset in range(span_days)
    }
    for scanned_at, status in rows:
        local_day = scanned_at.astimezone(LOCAL_TZ).date()
        bucket = by_day.get(local_day)
        if bucket is None:
            continue
        if status == AttendanceStatus.present:
            bucket["present"] += 1
        elif status == AttendanceStatus.late:
            bucket["late"] += 1

    points: list[WeeklyAttendancePointOut] = []
    for offset in range(span_days):
        day = from_date + timedelta(days=offset)
        counts = by_day[day]
        if day > today:
            points.append(
                WeeklyAttendancePointOut(
                    day=_day_label(day, use_weekday=use_weekday),
                    present=0,
                    late=0,
                )
            )
        else:
            points.append(
                WeeklyAttendancePointOut(
                    day=_day_label(day, use_weekday=use_weekday),
                    present=counts["present"],
                    late=counts["late"],
                )
            )
    return points


def build_dashboard(
    db: Session,
    *,
    from_date: date | None = None,
    to_date: date | None = None,
) -> DashboardOut:
    from app.core.ttl_cache import cache_get, cache_set

    today = datetime.now(tz=LOCAL_TZ).date()
    if from_date is None or to_date is None:
        week_from, week_to = current_week_dates(
            datetime.combine(today, datetime.min.time(), tzinfo=LOCAL_TZ)
        )
        from_date = from_date or week_from
        to_date = to_date or today
    if to_date < from_date:
        from_date, to_date = to_date, from_date

    cache_key = f"admin:dashboard:{from_date}:{to_date}"
    cached = cache_get(cache_key)
    if isinstance(cached, DashboardOut):
        return cached

    series = _attendance_series(
        db, from_date=from_date, to_date=to_date, today=today
    )
    present_total = sum(point.present for point in series)
    late_total = sum(point.late for point in series)

    college_ranks = rank_borrows(
        db,
        group_by="college",
        from_date=from_date,
        to_date=to_date,
    )
    org_ranks = rank_borrows(
        db,
        group_by="organization",
        from_date=from_date,
        to_date=to_date,
        limit=5,
    )

    payload = DashboardOut(
        kpis=_build_kpis(db, from_date=from_date, to_date=to_date),
        weekly_attendance=series,
        attendance_status=[
            StatusSliceOut(name="Present", value=present_total),
            StatusSliceOut(name="Late", value=late_total),
        ],
        borrows_by_college=[
            NamedCountOut(name=rank.label, count=rank.count)
            for rank in college_ranks
        ],
        top_organizations=[
            NamedCountOut(name=rank.label, count=rank.count)
            for rank in org_ranks
        ],
    )
    cache_set(cache_key, payload)
    return payload
