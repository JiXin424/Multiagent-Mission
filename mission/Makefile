.PHONY: install test run clean

install:
	pip3 install -e ".[dev]" --break-system-packages

test:
	python3 -m pytest tests/ -v

run:
	python3 main.py $(ARGS)

clean:
	rm -rf .mission/ __pycache__ *.egg-info
