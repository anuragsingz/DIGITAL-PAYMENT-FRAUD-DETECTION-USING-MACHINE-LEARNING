"""
PaySim-Schema Synthetic Mobile Money Dataset Generator.

Generates realistic digital payment transaction records matching the Kaggle PaySim
schema (`step`, `type`, `amount`, `nameOrig`, `oldbalanceOrg`, `newbalanceOrig`,
`nameDest`, `oldbalanceDest`, `newbalanceDest`, `isFraud`, `isFlaggedFraud`).

Note: If you download the full Kaggle PaySim CSV (`PS_20174392719_1491204394573_log.csv`
or `paysim.csv`) into `ml/dataset/`, `train.py` will automatically prefer it.
"""

from __future__ import annotations

import argparse
from pathlib import Path
import numpy as np
import pandas as pd


TYPES = ["CASH_OUT", "PAYMENT", "CASH_IN", "TRANSFER", "DEBIT"]
TYPE_PROBS = [0.352, 0.338, 0.220, 0.083, 0.007]


def generate_paysim_dataset(
    n_rows: int = 60000,
    fraud_ratio: float = 0.018,
    seed: int = 42,
    output_path: Path | None = None,
) -> pd.DataFrame:
    """Generate a PaySim-compatible dataset with realistic fraud patterns and noise."""
    rng = np.random.default_rng(seed)

    n_fraud = int(round(n_rows * fraud_ratio))
    n_legit = n_rows - n_fraud

    # --- Legitimate transactions ---
    legit_types = rng.choice(TYPES, size=n_legit, p=TYPE_PROBS)
    legit_steps = rng.integers(1, 744, size=n_legit)

    legit_amounts = np.zeros(n_legit, dtype=float)
    legit_old_orig = np.zeros(n_legit, dtype=float)
    legit_new_orig = np.zeros(n_legit, dtype=float)
    legit_old_dest = np.zeros(n_legit, dtype=float)
    legit_new_dest = np.zeros(n_legit, dtype=float)

    for i, tx_type in enumerate(legit_types):
        if tx_type == "PAYMENT":
            amt = float(np.round(rng.lognormal(mean=8.2, sigma=0.95), 2))
            amt = min(amt, 45000.0)
            old_o = float(np.round(amt * rng.uniform(1.1, 12.0) + rng.uniform(500, 20000), 2))
            new_o = float(np.round(max(0.0, old_o - amt), 2))
            # PaySim merchants (M...) typically report 0/0 dest balance
            old_d = 0.0
            new_d = 0.0
        elif tx_type == "CASH_IN":
            amt = float(np.round(rng.lognormal(mean=10.6, sigma=0.85), 2))
            amt = min(amt, 450000.0)
            old_o = float(np.round(rng.lognormal(mean=10.8, sigma=1.1), 2))
            new_o = float(np.round(old_o + amt, 2))
            old_d = float(np.round(rng.lognormal(mean=11.0, sigma=1.1), 2))
            new_d = float(np.round(max(0.0, old_d - amt), 2))
        elif tx_type == "CASH_OUT":
            amt = float(np.round(rng.lognormal(mean=10.5, sigma=0.95), 2))
            amt = min(amt, 480000.0)
            # Realistic overlap: full account closures, small balances, or partial withdrawals
            roll = rng.random()
            if roll < 0.08:
                old_o = amt
                new_o = 0.0
            elif roll < 0.25:
                old_o = float(np.round(rng.uniform(0.0, amt * 0.4), 2))
                new_o = 0.0
            else:
                old_o = float(np.round(amt + rng.uniform(250.0, 220000.0), 2))
                new_o = float(np.round(max(0.0, old_o - amt), 2))
            old_d = float(np.round(rng.lognormal(mean=11.2, sigma=1.2), 2))
            if rng.random() < 0.05:
                new_d = old_d
            else:
                new_d = float(np.round(old_d + amt, 2))
        elif tx_type == "TRANSFER":
            amt = float(np.round(rng.lognormal(mean=11.2, sigma=1.05), 2))
            amt = min(amt, 1200000.0)
            roll = rng.random()
            if roll < 0.07:
                old_o = amt
                new_o = 0.0
            elif roll < 0.22:
                old_o = float(np.round(rng.uniform(0.0, amt * 0.5), 2))
                new_o = 0.0
            else:
                old_o = float(np.round(amt + rng.uniform(500.0, 400000.0), 2))
                new_o = float(np.round(max(0.0, old_o - amt), 2))
            old_d = float(np.round(rng.lognormal(mean=11.4, sigma=1.2), 2))
            # Occasional delay in dest balance update in legit transfers
            if rng.random() < 0.10:
                new_d = old_d
            else:
                new_d = float(np.round(old_d + amt, 2))
        else:  # DEBIT
            amt = float(np.round(rng.lognormal(mean=8.5, sigma=0.9), 2))
            amt = min(amt, 50000.0)
            old_o = float(np.round(amt + rng.uniform(500.0, 80000.0), 2))
            new_o = float(np.round(old_o - amt, 2))
            old_d = float(np.round(rng.lognormal(mean=10.5, sigma=1.0), 2))
            new_d = float(np.round(old_d + amt, 2))

        legit_amounts[i] = max(1.0, amt)
        legit_old_orig[i] = old_o
        legit_new_orig[i] = new_o
        legit_old_dest[i] = old_d
        legit_new_dest[i] = new_d

    legit_df = pd.DataFrame(
        {
            "step": legit_steps,
            "type": legit_types,
            "amount": legit_amounts,
            "nameOrig": [f"C{rng.integers(100000000, 999999999)}" for _ in range(n_legit)],
            "oldbalanceOrg": legit_old_orig,
            "newbalanceOrig": legit_new_orig,
            "nameDest": [
                f"{'M' if t == 'PAYMENT' else 'C'}{rng.integers(100000000, 999999999)}"
                for t in legit_types
            ],
            "oldbalanceDest": legit_old_dest,
            "newbalanceDest": legit_new_dest,
            "isFraud": 0,
            "isFlaggedFraud": 0,
        }
    )

    # --- Fraudulent transactions (PaySim signatures + realistic variance) ---
    fraud_types = rng.choice(["TRANSFER", "CASH_OUT", "DEBIT"], size=n_fraud, p=[0.49, 0.49, 0.02])
    # Slightly higher probability of off-hours steps for fraud
    fraud_steps = np.where(
        rng.random(n_fraud) < 0.45,
        rng.integers(0, 30, size=n_fraud) * 24 + rng.choice([0, 1, 2, 3, 4, 22, 23], size=n_fraud),
        rng.integers(1, 744, size=n_fraud),
    )
    fraud_steps = np.clip(fraud_steps, 1, 743)

    fraud_amounts = np.zeros(n_fraud, dtype=float)
    fraud_old_orig = np.zeros(n_fraud, dtype=float)
    fraud_new_orig = np.zeros(n_fraud, dtype=float)
    fraud_old_dest = np.zeros(n_fraud, dtype=float)
    fraud_new_dest = np.zeros(n_fraud, dtype=float)
    flagged_fraud = np.zeros(n_fraud, dtype=int)

    for i, tx_type in enumerate(fraud_types):
        # Mix high-value drains and mid-value account takeovers
        if rng.random() < 0.72:
            amt = float(np.round(rng.lognormal(mean=12.3, sigma=1.05), 2))
            amt = float(np.clip(amt, 15000.0, 3500000.0))
        else:
            amt = float(np.round(rng.uniform(3500.0, 45000.0), 2))

        if rng.random() < 0.78:
            # Complete account drain (classic PaySim fraud behavior)
            old_o = amt
            new_o = 0.0
        else:
            # Stealthy partial drain leaving small residual balance
            old_o = float(np.round(amt + rng.uniform(100.0, 18000.0), 2))
            new_o = float(np.round(max(0.0, old_o - amt), 2))

        if tx_type == "TRANSFER":
            # In PaySim, fraudulent TRANSFER often shows dest balance unchanged (mule drop)
            if rng.random() < 0.75:
                old_d = 0.0
                new_d = 0.0
            else:
                old_d = float(np.round(rng.uniform(0.0, 50000.0), 2))
                new_d = old_d
        else:  # CASH_OUT or DEBIT
            old_d = float(np.round(rng.uniform(0.0, 180000.0), 2))
            if rng.random() < 0.40:
                new_d = old_d
            else:
                new_d = float(np.round(old_d + amt, 2))

        fraud_amounts[i] = amt
        fraud_old_orig[i] = old_o
        fraud_new_orig[i] = new_o
        fraud_old_dest[i] = old_d
        fraud_new_dest[i] = new_d
        if tx_type == "TRANSFER" and amt > 200000:
            flagged_fraud[i] = 1

    fraud_df = pd.DataFrame(
        {
            "step": fraud_steps,
            "type": fraud_types,
            "amount": fraud_amounts,
            "nameOrig": [f"C{rng.integers(100000000, 999999999)}" for _ in range(n_fraud)],
            "oldbalanceOrg": fraud_old_orig,
            "newbalanceOrig": fraud_new_orig,
            "nameDest": [f"C{rng.integers(100000000, 999999999)}" for _ in range(n_fraud)],
            "oldbalanceDest": fraud_old_dest,
            "newbalanceDest": fraud_new_dest,
            "isFraud": 1,
            "isFlaggedFraud": flagged_fraud,
        }
    )

    df = pd.concat([legit_df, fraud_df], ignore_index=True)
    df = df.sort_values("step", kind="mergesort").reset_index(drop=True)

    if output_path is not None:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(output_path, index=False)

    return df


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate PaySim-schema synthetic fraud dataset")
    parser.add_argument("--rows", type=int, default=60000)
    parser.add_argument("--fraud-ratio", type=float, default=0.018)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parent / "paysim_synthetic.csv",
    )
    args = parser.parse_args()
    df = generate_paysim_dataset(
        n_rows=args.rows,
        fraud_ratio=args.fraud_ratio,
        seed=args.seed,
        output_path=args.output,
    )
    print(f"Generated {len(df)} rows ({int(df['isFraud'].sum())} fraud) -> {args.output}")
