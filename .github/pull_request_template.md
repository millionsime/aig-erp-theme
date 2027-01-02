## Summary

Briefly describe what changed and why.

## Pre-PR Checklist

All items below must be completed and checked before this PR can be merged or deployed:

- [ ] Tested locally on my dev environment (`bench build`, `bench migrate`, login/desk UI, and affected pages work without errors)
- [ ] Pulled latest `develop` and resolved all merge conflicts cleanly
- [ ] Tested end-to-end against the business process and verified UI, navigation, responsiveness, and edge cases
- [ ] Verified roles, permissions, DocTypes, and fixtures (`bench export-fixtures` if applicable) with no unintended ERPNext/HRMS side effects
- [ ] Verified no hardcoded/static site data, debug statements, console logs, or unrelated changes are included
- [ ] Ran tests and lint checks locally and confirmed everything passes
