# Security Policy

## Client-Side Privacy Model
- Living Heart Constellation is a **100% static client-side web application**.
- Instant shared gift links (`#gift=...`) compress data into the URL fragment using `lz-string`; browsers do not transmit URL fragments to static hosting servers.
- Optional entry passcodes and keyword-sealed love letters support `sha256:<hex>` digests so forks/templates do not expose plaintext passcodes in `src/content/*.json`. Remember that client-side passcodes act as a romantic "gift wrap" deterrent rather than server-grade cryptographic access control; avoid storing highly sensitive legal/financial documents inside static client bundles.

## Reporting a Vulnerability
If you discover an XSS vector, unsafe URL parser, or dependency security issue, please open a **GitHub Security Advisory** (private vulnerability report) on the repository rather than posting an exploit publicly.
