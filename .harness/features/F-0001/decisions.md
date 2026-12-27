# F-0001 · Decisions

## Keep approval separate from configuration validation

REQ-0001-02 requires an approval tied to the pushed commit. Retain the existing
launcher and approval store. A successful profile lint alone cannot grant approval.

## Share the command registry

REQ-0001-01 and REQ-0001-03 use the same project profile for discovery,
local execution and hosted jobs. Keep publication credentials in the provider
job. The verifier adapter remains replaceable.
