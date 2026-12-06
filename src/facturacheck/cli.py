import argparse
import sys
from pathlib import Path

from facturacheck.samples import write_samples


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="facturacheck")
    commands = parser.add_subparsers(dest="command", required=True)
    serve = commands.add_parser("serve", help="Run the web app and the API")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8000)
    samples = commands.add_parser("samples", help="Write the nine sample XML files to a folder")
    samples.add_argument("--out", default="samples")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.command == "samples":
        for path in write_samples(Path(args.out)):
            print(path)
        return 0
    import uvicorn

    uvicorn.run("facturacheck.api:app", host=args.host, port=args.port)
    return 0


if __name__ == "__main__":
    sys.exit(main())
