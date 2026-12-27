# source me. Lab-only environment: nothing is added to the system trust store.
LAB="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; export LAB
SRC="${SRC:-$LAB/src}"; export SRC
[ -d "$SRC/_tools/dotnet" ] && export DOTNET_ROOT="$SRC/_tools/dotnet" PATH="$SRC/_tools/dotnet:$PATH"
export DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1 NEXT_TELEMETRY_DISABLED=1
case ",${NO_PROXY:-}," in *,.test,*) ;; *) export NO_PROXY="${NO_PROXY:+$NO_PROXY,}.test"; export no_proxy="$NO_PROXY";; esac
if [ -f "$LAB/run/tls/bundle.crt" ]; then
  export NODE_EXTRA_CA_CERTS="$LAB/run/tls/bundle.crt" SSL_CERT_FILE="$LAB/run/tls/bundle.crt"
fi
