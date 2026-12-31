#!/bin/sh
# Proves what can be proven. Add --prove to check that the tests can fail.
here="$(dirname "$0")"
python3 "$here/test/worlds_test.py" || exit 1
python3 "$here/test/near_stars_test.py" || exit 1
exec python3 "$here/tools/test.py" "$@"
