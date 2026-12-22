# Run with 'sh check.sh' and DOTNET set to the SDK's dotnet executable.
set -eu
: "${DOTNET:?Set DOTNET to the SDK executable}"
cd "$(dirname "$0")"
work=$(mktemp -d "${TMPDIR:?}/atelier-core.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
trap 'exit 1' HUP INT TERM
export DOTNET_CLI_HOME="$work" TMPDIR="$work"
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE=true
node trace.mjs "$work"
"$DOTNET" build CoreCheck.csproj --artifacts-path "$work/out" --disable-build-servers
"$DOTNET" "$work/out/bin/CoreCheck/debug/CoreCheck.dll" "$work"
