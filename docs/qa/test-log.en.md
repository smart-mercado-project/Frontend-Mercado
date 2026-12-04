# QA Test Log: App Purchase Flow

Baseline document for code freeze regression.

**Source user stories:** US01, US02, US04, US06, US08, US20, US15, US16, US12 (UC020), US17 (UC021)
**Related issues:** [Backend-Mercado #13](https://github.com/smart-mercado-project/Backend-Mercado/issues/13) (Sprint 2 purchase flow), [Backend-Mercado #23](https://github.com/smart-mercado-project/Backend-Mercado/issues/23) (Sprint 3 end-to-end purchase flow), [Backend-Mercado #42](https://github.com/smart-mercado-project/Backend-Mercado/issues/42) (exploratory validation, outside this document's scope)

## 1. Scope

This document is the **formal, reproducible record** of test cases for the app flows: what was tested, with which build and device, and whether it passed or failed. It serves as the baseline for code freeze regression.

**Includes**
- One table per flow: ID, precondition, steps, expected result, actual result, status, evidence, build and device, date, and related issue.
- Flows: sign-up with verification code, login, password recovery, profile and default budget, lists, starting and resuming a purchase, adding a product (barcode, search, history, shelf label), comparing and replacing, reviewing and completing.
- Tests already validated in issues #13 and #23, recorded retroactively.
- Every failure recorded as a **Bug** issue.

**Does not include**
- Exploratory validation with screenshots and reports of inconsistencies (issue #42).
- Implementation of automated tests.
- Features that are not yet in `dev`.

**Dependencies:** current app `dev` build and staging API.

**How to validate:** choose a recorded case and reproduce it by following the steps.

---

## 2. Test Environment

| Item | Valor |
|---|---|
| App build (`dev`) | dev@990b05e |
| Staging API | http://localhost:18080 / dev@990b05e |
| Devices | Moto g17, OS version: Android 15;  Redmi note 9S, OS version: Android 12; Galaxy A54, OS version: Android 17   |
| Tester(s) | Rodrigo Silva da Luz |
| Test period | 04/11/2026 - 11/11/2026 |

## 3. Legend

**Status:** `Passed`, `Failed`, `Blocked`, `Not run`
**Evidence:** link to a screenshot, video, or log (store files in `docs/qa/evidence/`)
**Issue:** link to a GitHub **Bug** issue (required for every `Failed` case)
**Retro:** case recorded retroactively from issues #13 / #23 or the daily report from the manual test session
**Exploratory origin:** failures already reported in issue #42 should only be referenced here; the inconsistency report remains there, while this document records the reproducible case and its result

---

## 4. Flows

### 4.1 Sign-up with Verification Code

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| SU-01 | Unregistered user | 1. Open sign-up. 2. Enter valid details. 3. Submit. 4. Enter the code received. | Account created and verified | TODO | Not run | TODO | TODO | TODO | n/a |
| SU-02 | Unregistered user | Enter an incorrect verification code | Error message; account remains unverified | TODO | Not run | TODO | TODO | TODO | n/a |
| SU-03 | Unregistered user | Request a new code | New code sent; old code invalidated | TODO | Not run | TODO | TODO | TODO | n/a |

### 4.2 Login

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| SI-01 | Existing verified account | Log in with valid credentials | User reaches the home screen | User reaches the home screen | Passed | TODO | dev@990b05e / Galaxy A54 | 04/11/2026 - 11/11/2026 | n/a |
| SI-02 | Existing verified account | Log in with an incorrect password | Error message; access denied | Error message; access denied | Passed | TODO | dev@990b05e / Galaxy A54, Moto g17 | 04/11/2026 - 11/11/2026 | n/a
### 4.3 Password Recovery

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| PR-01 | Existing verified account | Request recovery, use the code/link, set a new password, and log in | Login works only with the new password | TODO | Not run | TODO | TODO | TODO | n/a |

### 4.4 Profile and Default Budget

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| PB-01 | Logged-in user | Edit profile details and save | Changes persist after reopening the app | Changes persist | Passed | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 09/11/2026 | n/a |
| PB-02 | Logged-in user | Set a default budget and start a new purchase | Purchase starts with the default budget applied | Purchase starts with the default budget applied | Passed | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 08/11/2026 | n/a |

### 4.5 Lists

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| LS-01 | Logged-in user | Create a list and add items | List is saved with its items | TODO | Passed | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 09/11/2026 | n/a |
| LS-02 | Lista existente | Edit and delete a list | Changes are reflected; deleted list disappears | TODO | Passed | TODO | dev@990b05e / Galaxy A54, Redmi note 9S | 09/11/2026 | n/a |

### 4.6 Start and Resume a Purchase

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| SP-01 (Retro) | Logged-in user | Start a new purchase | New purchase is created and opened | Works as expected (manual session) | Passed | TODO | dev@990b05e/Moto g17 | 10/11/2026 | n/a |
| SP-02 | Purchase in progress | Close and reopen the app | User resumes the same purchase with items preserved | User resumes the same purchase with items preserved | Passed | TODO | dev@990b05e/Moto g17 | 10/11/2026 | n/a |

### 4.7 Add a Product

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| AP-01 (Retro) | Purchase open | Scan a barcode in a low-light environment | Code is scanned and product is added | Barcode scanned successfully in low light | Passed | TODO | dev@990b05e/Moto g17 | 04/11/2026 | n/a |
| AP-02 (Retro) | Purchase open | Enter a product manually | Product added | Works correctly | Passed | TODO | dev@990b05e/Moto g17 | 10/11/2026 | n/a |
| AP-03 (Retro) | Purchase open | Select and add products from the catalog | Products appear in the purchase | Works as expected | Passed | TODO | dev@990b05e/Moto g17 | 04/11/2026 | n/a |
| AP-04 (Retro) | Purchase open | Scan products and check the identified name | Each product is identified correctly | Some products are incorrectly identified as "Café Pilão" | **Failed** | TODO | dev@990b05e/Moto g17, Redmi note 9S | 04/11/2026 | `TODO: Bug issue link` (include a barcode example) |
| AP-05 (Retro) | Product already added | Edit the selected product quantity | Quantity updated and total recalculated | Unable to edit the quantity | **Failed** | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | `TODO: Bug issue link` |
| AP-06 | Purchase open | Add a product using text search | Product is found and added | A product can be added using text search  | Passed | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |
| AP-07 | Existing purchase history | Add a product from history | Product added | TODO | Not run | TODO | TODO | TODO | n/a |
| AP-08 | Purchase open | Add a product using the shelf label | Product and price are read and added | TODO | Passed | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |

### 4.8 Compare and Replace

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| CS-01 (Retro) | Product in purchase | Compare products by unit price | Comparison is correct and sorted | Works as expected | Passed | TODO |	dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |
| CS-02 (Retro) | Product in purchase | Replace with a better-value alternative | Product is replaced and total is updated | Replacement works | Passed | TODO | 	dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |
| CS-03 (Retro) | Alternative displayed | Check whether the alternative shows which supermarket offers it | Supermarket is displayed | Supermarket is not displayed yet (feature in development) | Blocked; feature has not been added yet | TODO | dev@990b05e/Moto g17, Redmi note 9S | 05/11/2026 | n/a |

### 4.9 Review and Complete

| ID | Precondition | Steps | Expected result | Actual result | Status | Evidence | Build / Device | Date | Issue |
|---|---|---|---|---|---|---|---|---|---|
| RC-01 (Retro) | Purchase with items | Open the review screen and complete the purchase | Review is correct; purchase is closed and saved | Works as expected | Passed | TODO | dev@990b05e/Moto g17, Redmi note 9S| 09/11/2026 | n/a |
| RC-02 | Purchase completed | Open purchase history | Completed purchase appears with the correct total | Works as expected | Passed | TODO | dev@990b05e/Moto g17, Redmi note 9S | 09/11/2026 | n/a |

---

## 5. Retroactive Cases from Issues #13 and #23

The issues were not accessible when this document was prepared (private repository). Add one row for each case validated in each issue, linking it to the flow tables in section 4.

| Source issue | Validated case | Associated test ID | Result | Notes |
|---|---|---|---|---|
| #13 | List creation and progress | LS-01 | Passed | Manual test |
| #13 | Purchase start | SP-01 | Passed | Source: daily report / manual session. |
| #13 | Basket update (edit quantity) | AP-05 | Failed | Fonte: daily. Unable to edit the quantity. Bug: TODO |
| #13 | Add product by barcode | AP-01, AP-04 | AP-01 Passed; AP-04 Failed | Source: daily report. AP-04 identifies some products as "Café Pilão". Bug: TODO |
| #13 | Manual product entry | AP-02 | Passed | Source: daily report / manual session. Date: TODO |
| #13 | Basket over budget | AP-09 (new) | Not run | Create the case in section 4.7 |
| #13 | Unknown barcode | AP-10 (new) | AP-10 Failed | Source: daily report. AP-04 identifies some products as "Café Pilão". Bug: TODO |
| #13 | Camera permission denied | AP-11 (new) | Passed | Create the case in section 4.7 |
| #23 | Start or resume a purchase | SP-01, SP-02 | SP-01 Passed; SP-02 Passed | SP-01 and SP-02 come from the daily report.  |
| #23 | Add by scanner or manually | AP-01, AP-02, AP-04 | AP-01 Passed; AP-02 Passed; AP-04 Failed | Fonte: daily |
| #23 | Basket item changes | AP-05 | Failed | Fonte: daily. Same bug as #13 |
| #23 | Product comparison | CS-01 | Passed | Source: daily report / manual session |
| #23 | Product replacement | CS-02, CS-03 | CS-02 Passed; CS-03 pending | CS-03: supermarket is not displayed yet. Blocked |
| #23 | Review and completion | RC-01, RC-02 | RC-01 Passed; RC-02 Passed | RC-01, RC-02 Manual session |
| #23 | Unrecognized barcode | AP-10 | AP-10 Failed | Same case as #13 |
| #23 | Camera permission denied | AP-11 | AP-11 Passed | Same case as #13 |
| #23 | API or network failure | AP-12 (new) | Not run | Create the case in section 4.7 |


## 6. Failure Summary

Every failure needs a Bug issue. If the failure was already reported in #42, link the corresponding Bug and mention #42 in the notes.

| Test ID | Brief description | Bug issue | Severity | Status |
|---|---|---|---|---|
| AP-04 | Products incorrectly identified as "Café Pilão" | TODO: Bug link | High | Open |
| AP-05 | Unable to edit the quantity of a selected product | TODO: Bug link | Medium | Open |
| AP-10 | Unknown barcode: TODO describe the observed failure | TODO: Bug link | TODO | Open |

**Not a failure:** CS-03 (supermarket not displayed) is `Blocked` because the feature is still in development. It does not require a Bug.


## 7. Completion Checklist

- [ ] Every flow in `dev` has test cases recorded with results
  - Missing: SU-01, SU-02, SU-03, PR-01, AP-07, AP-09 e AP-12 (todos `Not run`).
- [ ] Every `Failed` case is linked to a Bug issue
  - Missing: Bugs for AP-04, AP-05, and AP-10, with links in sections 4 and 6.
- [ ] Build and devices are filled in (section 2 and each row)
  - Missing: Build / Device in rows not yet run; confirm the staging API (currently `localhost`).
- [ ] Cases from issues #13 and #23 are recorded (section 5)
  - Missing: create AP-09 through AP-12 in section 4.7 and correct the AP-10 note.
- [ ] A reviewer reproduced at least one recorded case by following the steps
  - Missing: ask another person to reproduce a case and record who and when.


