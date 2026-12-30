"""Print stored test metrics or calculate a quick dataset summary."""
import argparse, json
from pathlib import Path
import pandas as pd
from ml.train import MODEL_DIR

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="dataset/processed/hourly_energy.csv")
    ap.add_argument("--household", required=True)
    args = ap.parse_args()
    path = MODEL_DIR / f"{args.household}_metadata.json"
    if not path.exists():
        raise SystemExit(f"No trained metadata at {path}. Run ml.train first.")
    print(json.dumps(json.loads(path.read_text(encoding="utf-8")), indent=2))

if __name__ == "__main__":
    main()
