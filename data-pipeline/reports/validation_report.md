# Data Pipeline Report

**Run Date:** 2026-12-13 10:52:22

**Status:** PASS

**Year Verified:** True

## File Summaries
- **mh_gw_2020.csv**: 36 districts (Hash: `b1b4ba4dfe5a2ec2...`)
- **mh_gw_2022.csv**: 34 districts (Hash: `8e3d8f724fd9fb82...`)
- **mh_gw_2024.csv**: 34 districts (Hash: `77ec0ed37ac9c784...`)
- **mh_gw_2025.csv**: 36 districts (Hash: `426b243a9177ade9...`)

## State Totals (BCM)
| Year | Recharge | Extraction | Stage % |
|---|---|---|---|
| 2020-21 | 33.03 | 16.5 | 52.99% |
| 2022-23 | 32.28 | 16.65 | 54.68% |
| 2024-25 | 32.01 | 16.63 | 54.99% |
| 2025-26 | 33.89 | 16.57 | 51.79% |

## Known Source Defects
- 2022 file: Corrupted `extractable` cell in Total(Ham) row.
- 2025 file: Volume header mislabelled as (bcm) instead of (ham).
- 2022/2024 files: Missing Mumbai and Mumbai Suburban rows.

## Assumptions
- 'Mumbai' in the source maps to 'Mumbai City'.

## Warnings / Issues Found
- [HARD ERROR] mh_gw_2023.csv: Unknown districts: {'Yavatmal'}
