# Security Policy

Think to Type is an open-source project. Source code is public under the MIT License; deployment credentials, runtime configuration, and hosted user data remain private.

## Supported Versions

| Version | Branch / Tag | Status |
| --- | --- | --- |
| v2.x | `main` | Supported |
| v1.x | `v1-nextjs` (`v1.0.0`) | Archived (no security updates) |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue with exploit details, secret leaks, or attack payloads.

Report vulnerabilities privately using GitHub **Private Vulnerability Reporting** under the repository's **Security -> Advisories** tab.

Please include:
- Affected route, module, or file path
- Steps to reproduce or a minimal proof of concept
- Potential impact and any suggested fix

Do not attach real user data, cookies, tokens, OAuth authorization codes, or database exports to reports. Use synthetic local data only.

## Self-Hosting & Forks

If you fork or self-host Think to Type, you operate an independent instance. Supply your own OAuth applications, bot-protection keys, application secrets, and database, and keep all credentials out of source control and client bundles.
