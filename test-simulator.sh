#!/bin/bash

# Test the reflection simulator with v3
curl -X POST \
  "https://oohrdabehxzzwdmpmcfv.supabase.co/functions/v1/simulate-reflection" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sbp_e58c05f699b54f92f303e83ea0a6c2a8e02e54e6" \
  -H "x-admin-key: admin_87bfbb2f6b33e1cba5a187b8041394f9cbd5ac9fd57d2b8317b43a1e61a3b288" \
  -d '{
    "scenarioKey": "custody_driving",
    "email": "ksmotomann@gmail.com",
    "version": 3
  }'
