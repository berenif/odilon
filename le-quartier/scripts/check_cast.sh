#!/usr/bin/env bash
# Numeric character, delivery and vehicle review. Uses the deployed mesh files.
set -euo pipefail
source env.sh
base=review/04-street
mkdir -p "$base" work
node tests/wheels.mjs --out="$base/wheels.json"
node tests/cabins.mjs --out="$base/cabins.json" --packets=work/cabin-frames.json
python tests/bodywork.py work/cabin-frames.json --out="$base/bodywork.json"
node tests/cabins.mjs --approach=true --out="$base/transfer.json" --packets=work/landing-poses.json
python tests/landing.py --out="$base/loading-bay.json"
node tests/fittings.mjs
python tests/tailoring.py --controls=work/tailoring.json --out="$base/tailoring.json"
node tests/delivery.mjs --out="$base/deliveries.json" --packets=work/parcel-frames.json
python tests/palms.py --out="$base/hands.json"
python tests/parcel_clearance.py --out="$base/parcel-clearance.json"
node tests/footfalls.mjs --out="$base/footfalls.json" --packets=work/sole-frames.json
python tests/ground.py --out="$base/ground.json"
python tests/drape.py --out="$base/drape.json"
node tests/canopies.mjs
python tests/canopies.py --out="$base/canopies.json" --verify

orders=review/05-life
mkdir -p "$orders"
node tests/orders.mjs --mode=both --count=5 --span=2450 --out="$orders/orders.json" --contact=work/contact.json --packets=work/orders-path.json
python tests/serving.py --out="$orders/counters.json"
python tests/purchases.py --out="$orders/sales-clearance.json"
python tests/grip_motion.py --frames=work/contact.json --cuff --count=5 --out="$orders/grips.json" --verify

