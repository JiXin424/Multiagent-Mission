import math

import pytest
from calculator import add, subtract, multiply, divide, sin, cos, tan


class TestAdd:
    def test_int_addition(self):
        assert add(2, 3) == 5

    def test_float_addition(self):
        assert add(1.5, 2.5) == 4.0

    def test_negative_addition(self):
        assert add(-1, 1) == 0

    def test_zero_addition(self):
        assert add(0, 0) == 0

    def test_int_float_mix(self):
        assert add(2, 3.5) == 5.5

    def test_large_numbers(self):
        assert add(10**6, 10**6) == 2 * 10**6


class TestSubtract:
    def test_int_subtraction(self):
        assert subtract(10, 4) == 6

    def test_float_subtraction(self):
        assert subtract(5.5, 2.0) == 3.5

    def test_negative_result(self):
        assert subtract(3, 7) == -4

    def test_zero_subtraction(self):
        assert subtract(5, 5) == 0

    def test_subtracting_negative(self):
        assert subtract(10, -3) == 13


class TestMultiply:
    def test_int_multiplication(self):
        assert multiply(4, 5) == 20

    def test_float_multiplication(self):
        assert multiply(2.5, 4) == 10.0

    def test_multiply_by_zero(self):
        assert multiply(100, 0) == 0

    def test_multiply_by_one(self):
        assert multiply(42, 1) == 42

    def test_negative_multiplication(self):
        assert multiply(-3, 7) == -21

    def test_multiply_negatives(self):
        assert multiply(-3, -4) == 12

    def test_int_float_mix(self):
        assert multiply(3, 1.5) == 4.5


class TestDivide:
    def test_int_division(self):
        assert divide(10, 2) == 5.0

    def test_float_division(self):
        assert divide(7.5, 2.5) == 3.0

    def test_divide_by_one(self):
        assert divide(42, 1) == 42.0

    def test_negative_division(self):
        assert divide(-10, 2) == -5.0

    def test_fractional_result(self):
        assert divide(1, 3) == pytest.approx(1 / 3)

    def test_divide_by_zero_raises(self):
        with pytest.raises(ValueError):
            divide(1, 0)

    def test_divide_zero_by_positive(self):
        assert divide(0, 5) == 0.0

    def test_divide_by_negative(self):
        assert divide(10, -2) == -5.0

    def test_zero_divisor_message(self):
        with pytest.raises(ValueError, match="division by zero"):
            divide(1, 0)


class TestSin:
    def test_sin_zero(self):
        assert sin(0) == 0.0

    def test_sin_pi_over_2(self):
        assert sin(math.pi / 2) == pytest.approx(1.0)

    def test_sin_pi(self):
        assert sin(math.pi) == pytest.approx(0.0)

    def test_sin_negative(self):
        assert sin(-math.pi / 2) == pytest.approx(-1.0)

    def test_sin_int_input(self):
        assert isinstance(sin(1), float)

    def test_sin_float_input(self):
        assert isinstance(sin(1.0), float)


class TestCos:
    def test_cos_zero(self):
        assert cos(0) == 1.0

    def test_cos_pi(self):
        assert cos(math.pi) == pytest.approx(-1.0)

    def test_cos_pi_over_2(self):
        assert cos(math.pi / 2) == pytest.approx(0.0)

    def test_cos_negative(self):
        assert cos(-math.pi) == pytest.approx(-1.0)

    def test_cos_int_input(self):
        assert isinstance(cos(1), float)

    def test_cos_float_input(self):
        assert isinstance(cos(1.0), float)


class TestTan:
    def test_tan_zero(self):
        assert tan(0) == 0.0

    def test_tan_pi_over_4(self):
        assert tan(math.pi / 4) == pytest.approx(1.0)

    def test_tan_pi_over_2_raises(self):
        with pytest.raises(ValueError):
            tan(math.pi / 2)

    def test_tan_negative_pi_over_2_raises(self):
        with pytest.raises(ValueError):
            tan(-math.pi / 2)

    def test_tan_3pi_over_2_raises(self):
        with pytest.raises(ValueError):
            tan(3 * math.pi / 2)

    def test_tan_negative(self):
        assert tan(-math.pi / 4) == pytest.approx(-1.0)

    def test_tan_int_input(self):
        assert isinstance(tan(1), float)

    def test_tan_float_input(self):
        assert isinstance(tan(1.0), float)
