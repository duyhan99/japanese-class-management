# Phase 10 — Bank QR code for tuition (plan)

**Status:** DELIVERED (option A, OD-41 decided 09-Dec-2026). Follow-up of OD-38.
**Priority:** P1. **Depends on:** Phase 7 (tuition). **Size:** small (one PR, no new table).

## Goal

The Teacher collects tuition by bank transfer. A QR code that a banking app can scan fills in the bank, the account, the **amount** and the **transfer note**. Every transfer then carries a note the Teacher can match to a tuition record (for example `HAKU HP 12-2026 MAI`), which makes "Ghi nhận thanh toán" quicker and avoids mistakes.

## How the QR is made

- **VietQR** (NAPAS, EMVCo format), supported by Vietnamese banking apps. The app builds the QR text itself from: bank (BIN), account number, account holder, amount (VND), transfer note. Then it draws the QR as an SVG on the server.
- No third-party API, no new origin (CSP unchanged), no cost. The QR modules come from the encoder core of `qrcode` (MIT) on the server; the page draws them as SVG and the browser makes the PNG for "Lưu ảnh". The EMVCo payload builder and its CRC are pure functions with unit tests.
- **Not in scope:** automatic matching of bank transfers (needs a paid bank-webhook service such as SePay or Casso, plus sharing bank data with a third party). The Teacher still presses "Ghi nhận thanh toán".

## Data

`app_settings` gets the bank details: bank BIN (chosen from a list of Vietnamese banks), account number, account holder (capitals, no accents), set through `set_bank_account()`. Teacher only (as the due day). The note is built by the app: `HP MM YYYY NAME`, at most 25 characters. Settings: section "Tài khoản nhận học phí" on `/t/tuition`; QR page: `/t/tuition/qr?id=<tuition id>` (without id: a test QR with no amount).

## Screens

| Who | Where | What |
|---|---|---|
| Teacher | Settings | Bank, account number, holder name. A preview QR to test with her own banking app. |
| Teacher | Tuition record | Button **Mã QR**: QR with that record's amount and note, full screen, to show on her phone in class or to save as an image and send by Zalo. |
| Student | — | Nothing (OD-41 = A). |

## OD-41 — Who sees the QR (DECIDED 09-Dec-2026: A)

OD-36 says students see no tuition data. Options:

| Option | Student sees | OD-36 |
|---|---|---|
| **A. Teacher only** | Nothing. The Teacher shows the QR on her phone or sends the image by Zalo. | Unchanged. |
| **B. Bank QR without amount** | A "Chuyển khoản học phí" card with the bank, account and a QR **without amount**; the student types the amount and note. | Unchanged (no tuition data), but notes will be inconsistent. |
| **C. Student sees own unpaid months** | A "Học phí" card: only their own **unpaid** months (month, amount, due date) with the QR for each. Paid history stays hidden. | **Reopened**: one new RPC `get_my_unpaid_tuition()`; no table access. |

**Recommendation:** start with **A** (smallest, no rule change). If the Teacher finds sending images tiring after a month, move to **C**.

## Acceptance criteria (draft)

- AC10.1 The QR scans in at least 3 common banking apps (Vietcombank, MB, Techcombank) and fills amount and note correctly. Checked by the owner (UAT).
- AC10.2 The payload builder passes unit tests: field lengths, VND without decimals, CRC16, Vietnamese accents removed from the note.
- AC10.3 Bank details are teacher-only (pgTAP); for option C, a student gets only their own unpaid rows.
