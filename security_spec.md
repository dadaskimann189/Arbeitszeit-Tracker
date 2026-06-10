# Security Specification (TDD) - Time Tracker Backend

## 1. Data Invariants
- **User Ownership Isolation**: A user can only access (`get`, `list`, `create`, `update`, `delete`) their own root document and subcollections.
- **Strict User Document Fields**: `hourlyRate` must be a positive number.
- **Strict TimeEntry Fields**: Creation requires standard structures including matching ISO dates, valid types, and positive values.

## 2. The "Dirty Dozen" Malicious Payloads
Here are 12 test vectors that must be strictly rejected:

1. **Identity Spoofing - External Read**: Attacker attempts to read `/users/alice` while authenticated as Bob. `Permission Denied`.
2. **Identity Spoofing - External Entry Creation**: Attacker attempts to create entry `/users/alice/entries/e1` as Bob. `Permission Denied`.
3. **Data Poisoning - Oversized ID**: Creating an entry with an ID of 500 characters. `Permission Denied` (must be <= 128 chars).
4. **Data Poisoning - Bad Characters ID**: Creating an entry with ID `/users/bob/entries/id$$%`. `Permission Denied`.
5. **Type Poisoning - String Hourly Rate**: Creating a User document where `hourlyRate` is `"fifty"` instead of a number. `Permission Denied`.
6. **Type Poisoning - Negative Hourly Rate**: Setting `hourlyRate` to `-25`. `Permission Denied`.
7. **Type Poisoning - Duration Type Mismatch**: Creating a TimeEntry where `durationSeconds` is a boolean. `Permission Denied`.
8. **Malicious Override - Null fields**: Submitting a TimeEntry payload missing mandatory fields (`startTime`, `endTime`, `durationSeconds`). `Permission Denied`.
9. **Tampering with Identity UID**: Creating a TimeEntry where the schema is injected with system attributes they shouldn't possess. `Permission Denied`.
10. **Shadow Updates - Extra Field**: Trying to perform an update with an un-whitelisted ghost field like `{ isAdmin: true }` or `{ isPremium: true }`. `Permission Denied`.
11. **Negative Earnings**: Creating a TimeEntry with negative earnings. `Permission Denied` (earnings >= 0).
12. **Future Dates or Extreme Value**: Backdating or injecting values designed to cause overflows. `Permission Denied`.

## 3. Test Runner Design
A test suite verifying that all of the above payloads are strictly rejected with `PERMISSION_DENIED`.
- Test Bob accesses Bob's resources: SUCCESS.
- Test Bob accesses Alice's resources: PERMISSION_DENIED.
- Test Invalid Schema structures on User configs: PERMISSION_DENIED.
- Test Invalid Schema structures on Entries: PERMISSION_DENIED.
