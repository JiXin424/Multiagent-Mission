import math


def add(a: int | float, b: int | float) -> int | float:
    return a + b


def subtract(a: int | float, b: int | float) -> int | float:
    return a - b


def multiply(a: int | float, b: int | float) -> int | float:
    return a * b


def divide(a: int | float, b: int | float) -> float:
    if b == 0:
        raise ValueError("division by zero")
    return a / b


def sin(x: int | float) -> float:
    return math.sin(x)


def cos(x: int | float) -> float:
    return math.cos(x)


def tan(x: int | float) -> float:
    remainder = abs(x) % math.pi
    if abs(remainder - math.pi / 2) < 1e-10:
        raise ValueError("tan undefined at odd multiples of pi/2")
    return math.tan(x)
