#!/bin/sh
# Proves what can be proven. Add --prove to check that the tests can fail.
exec python3 "$(dirname "$0")/tools/test.py" "$@"
