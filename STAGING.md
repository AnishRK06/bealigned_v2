# BeAligned Staging Environment

## What is Staging?

Staging is a test environment that mirrors production but allows us to safely test new features and changes before they go live. Think of it as a "practice version" of the real app where we can make sure everything works perfectly before releasing it to all users.

## Accessing Staging

**Staging URL:** https://staging.bealigned.app

This is a completely separate environment from production. Any data you create here will NOT appear in the production app at https://bealigned.app.

## What to Test

When testing new features in staging, please check:

### Core Functionality
- [ ] Sign up with a test alignment code
- [ ] Create a reflection session
- [ ] Complete all 7 phases of a reflection
- [ ] View reflection history
- [ ] Access dashboard

### Specific Features (when applicable)
- [ ] Free First Win coaching requests
- [ ] Multi-Anchor Why reminders
- [ ] Email notifications
- [ ] Survey flows
- [ ] Admin features (if you have admin access)

## Test Credentials

### Alignment Codes for Staging
Use these codes to test signup in staging:

- `DSNCOMMUNITY` - Standard user access
- `DEMODAY` - Demo access
- `LETITFLOW` - Standard access
- `BEFLOW1` - Standard access with survey

### Test Users
If you need pre-created test accounts, contact the development team.

## Differences from Production

| Feature | Production | Staging |
|---------|-----------|---------|
| **URL** | bealigned.app | staging.bealigned.app |
| **Database** | Production data | Separate staging data |
| **User Accounts** | Real users | Test users only |
| **Payments** | Real Stripe payments | Test mode (optional) |
| **Emails** | Sent to real emails | Sent to test emails |
| **Data Persistence** | Permanent | May be reset periodically |

## Important Notes

⚠️ **Data in staging may be reset** - Don't rely on staging data being permanent. We may periodically refresh the staging database.

⚠️ **Use test emails only** - Don't use your real email address when testing. Use a test email like `yourname+staging@gmail.com`.

⚠️ **Separate accounts** - Your production account and staging account are completely separate. You'll need to create a new account in staging.

## Reporting Issues

When you find a bug or issue in staging:

1. **Check if it's reproducible** - Try the same steps again
2. **Document the steps** - Write down exactly what you did
3. **Take screenshots** - Visual evidence is very helpful
4. **Note the environment** - "Staging" or "Production"
5. **Report it** - Share with the development team

### Issue Report Template

```
**Environment:** Staging
**URL:** https://staging.bealigned.app
**User:** (your test account email)
**Feature:** (e.g., Free First Win, Reflection Session, etc.)

**Steps to Reproduce:**
1. Go to...
2. Click on...
3. Enter...
4. See error

**Expected Behavior:**
What you expected to happen

**Actual Behavior:**
What actually happened

**Screenshots:**
(attach screenshots)

**Browser/Device:**
(e.g., Chrome on Mac, Safari on iPhone 13, etc.)
```

## Workflow for New Features

When a new feature is ready for testing:

1. **Development team** merges feature to `staging` branch
2. **Staging deployment** happens automatically (takes ~2-3 minutes)
3. **Notification sent** to UAT testers that feature is ready
4. **UAT testing** begins on staging.bealigned.app
5. **Issues reported** and fixed on staging
6. **Final approval** given by UAT lead
7. **Production deployment** - Feature merged to `main` branch
8. **Live on production** at bealigned.app

## UAT Testing Checklist

Use this checklist when testing a new feature:

### Before Testing
- [ ] Confirm feature is deployed to staging
- [ ] Know what feature you're testing
- [ ] Have test credentials ready
- [ ] Clear browser cache (if needed)

### During Testing
- [ ] Test the happy path (everything works)
- [ ] Test edge cases (unusual inputs)
- [ ] Test error scenarios (wrong data, missing fields)
- [ ] Test on different devices (desktop, mobile)
- [ ] Test on different browsers (Chrome, Safari, Firefox)

### After Testing
- [ ] Document any issues found
- [ ] Confirm working features
- [ ] Provide feedback to development team
- [ ] Sign off on feature (if approved)

## FAQ

**Q: Can I use my production account in staging?**
A: No, staging has a separate database. You need to create a new account.

**Q: Will my staging data appear in production?**
A: No, they are completely separate environments.

**Q: How often is staging updated?**
A: Staging is updated whenever new features are ready for testing.

**Q: Can I share my staging data with others?**
A: Staging data is for testing only and may be reset. Don't rely on it being permanent.

**Q: What if staging is broken?**
A: Contact the development team immediately. Production is unaffected.

**Q: How do I know when something is ready to test?**
A: The development team will notify UAT testers when features are deployed to staging.

## Contact

For questions about staging or UAT testing:
- **Development Team:** [contact info]
- **UAT Lead:** [contact info]

---

Last Updated: December 15, 2025
