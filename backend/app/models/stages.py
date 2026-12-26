
ORDER_PLACED = "ORDER_PLACED"
CUTTING = "CUTTING"
MAGGAM = "MAGGAM"
STITCHING = "STITCHING"

READY = "READY_FOR_DELIVERY"
DELIVERED = "DELIVERED"
CANCELLED = "CANCELLED"

CLOSED = [DELIVERED, CANCELLED]

ALL_STAGES = [
    ORDER_PLACED,
    CUTTING,
    MAGGAM,
    STITCHING,
    READY,
    DELIVERED,
]


def flow(maggam: bool) -> list[str]:
    stages = [ORDER_PLACED, CUTTING]

    if maggam:
        stages.append(MAGGAM)

    stages.extend([STITCHING, READY])
    return stages
