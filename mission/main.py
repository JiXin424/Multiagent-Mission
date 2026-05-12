#!/usr/bin/env python3
"""Mission — Multi-Agent Mission Orchestration System."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from engine.mission_engine import MissionEngine
from engine.state_manager import StateManager


def get_workdir(args: argparse.Namespace) -> Path:
    return Path(args.workdir).resolve()


def cmd_plan(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    print(f"Planning mission: {args.goal}")
    engine.plan(args.goal)
    print("Plan complete. Review .mission/ directory.")
    print("Run `python3 main.py approve` when ready.")


def cmd_approve(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    engine.approve()
    print("Mission approved. Run `python3 main.py execute` to start.")


def cmd_execute(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    print("Executing mission...")
    engine.execute()
    sm = StateManager(workdir)
    meta = sm.load_metadata()
    print(f"Mission status: {meta.status if meta else 'unknown'}")


def cmd_run(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    engine = MissionEngine(workdir)
    print(f"Running mission: {args.goal}")
    engine.run(args.goal, auto_approve=args.auto_approve)
    sm = StateManager(workdir)
    meta = sm.load_metadata()
    print(f"Mission status: {meta.status if meta else 'unknown'}")


def cmd_serve(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    import uvicorn
    from server.app import create_app
    app = create_app(workdir)
    print(f"Mission Control serving at http://localhost:{args.port}")
    print(f"Watching: {workdir}")
    uvicorn.run(app, host="0.0.0.0", port=args.port, log_level="info")


def cmd_status(args: argparse.Namespace) -> None:
    workdir = get_workdir(args)
    sm = StateManager(workdir)
    meta = sm.load_metadata()
    if meta is None:
        print("No mission found.")
        return
    print(f"Mission: {meta.id}")
    print(f"Goal: {meta.goal}")
    print(f"Status: {meta.status}")
    print(f"Approved: {meta.approved}")
    fl = sm.load_features()
    if fl:
        for f in fl.features:
            print(f"  {f.id}: {f.title} [{f.status}]")
            if f.actual_time_minutes is not None:
                print(f"    Time: {f.actual_time_minutes:.1f}m / {f.estimated_time_minutes}m est")


def cli() -> None:
    parser = argparse.ArgumentParser(description="Mission — Multi-Agent Mission Orchestration")
    parser.add_argument("--workdir", default=".", help="Working directory (default: current)")
    sub = parser.add_subparsers(dest="command", required=True)

    p_plan = sub.add_parser("plan", help="Plan a new mission")
    p_plan.add_argument("goal", help="Mission goal description")
    p_plan.set_defaults(func=cmd_plan)

    p_approve = sub.add_parser("approve", help="Approve the planned mission")
    p_approve.set_defaults(func=cmd_approve)

    p_execute = sub.add_parser("execute", help="Execute the approved mission")
    p_execute.set_defaults(func=cmd_execute)

    p_run = sub.add_parser("run", help="Plan, approve, and execute in one command")
    p_run.add_argument("goal", help="Mission goal description")
    p_run.add_argument("--auto-approve", action="store_true", help="Skip manual approval")
    p_run.set_defaults(func=cmd_run)

    p_serve = sub.add_parser("serve", help="Start Mission Control web server")
    p_serve.add_argument("--port", type=int, default=8000, help="Port (default: 8000)")
    p_serve.set_defaults(func=cmd_serve)

    p_status = sub.add_parser("status", help="Show mission status")
    p_status.set_defaults(func=cmd_status)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    cli()
