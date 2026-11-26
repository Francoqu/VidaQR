# Ejecuta OWASP ZAP Baseline contra el backend local en puerto 4000
# Requiere Docker Desktop iniciado.
$ErrorActionPreference = "Stop"

docker run --rm -t `
  -v "${PWD}/backend:/zap/wrk/:rw" `
  ghcr.io/zaproxy/zaproxy:stable `
  zap-baseline.py -t http://host.docker.internal:4000/health -r zap-report.html
