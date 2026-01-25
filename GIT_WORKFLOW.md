# BeAligned Git Workflow - Team Standards

This document defines the standard git workflow for all BeAligned development. Follow this process for every feature, bugfix, and enhancement.

---

## Branch Strategy

### Main Branches
- **`main`** - Production branch (auto-deploys to https://bealigned.com via Vercel)
- **`staging`** - UAT/testing branch (auto-deploys to Vercel staging environment)

### Feature Branches
- **Format:** `feature/descriptive-name` or `fix/descriptive-name`
- **Examples:**
  - `feature/add-password-reset`
  - `feature/dashboard-improvements`
  - `fix/reflection-popup-timing`
  - `fix/login-validation-error`

### Branch Naming Rules
✅ **Good:**
- `feature/add-payment-integration`
- `fix/survey-modal-timing`
- `feature/improve-phase-transitions`

❌ **Bad:**
- `roberts-changes` (no developer names)
- `updates` (too vague)
- `temp` (not descriptive)

---

## Complete Development Workflow

### Step 1: Start From Staging

Always branch from `staging` (not `main`) for new work:

```bash
# Ensure you're on staging
git checkout staging

# Get latest changes
git pull origin staging

# Create your feature branch
git checkout -b feature/your-feature-name
```

**Why staging?** Staging contains the latest approved code. Main only gets updates after UAT testing.

---

### Step 2: Make Your Changes

1. **Write code**
   - Keep changes focused on one feature/fix
   - Test locally as you go

2. **Test locally**
   ```bash
   # Ensure Docker is running
   docker ps

   # Ensure local Supabase is running
   npx supabase status

   # Run the app
   npx expo start --clear
   ```

3. **Test all affected features**
   - Test the specific feature you changed
   - Test related features that might be affected
   - Test edge cases

---

### Step 3: Commit Your Changes

Use clear, descriptive commit messages following this format:

```bash
git add [files]
git commit -m "type: Brief description

- Detailed change 1
- Detailed change 2
- Detailed change 3

Tested: [what you tested]

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

**Commit Types:**
- `feat:` - New feature
- `fix:` - Bug fix
- `refactor:` - Code restructuring (no behavior change)
- `docs:` - Documentation only
- `style:` - Formatting, white-space (no code change)
- `test:` - Adding/updating tests
- `chore:` - Maintenance tasks

**Example:**
```bash
git commit -m "fix: Show reflection welcome modal on all entry points

- Move modal trigger from explicit startSession() to universal detection
- Add modal check in loadOrCreateSession() for new sessions
- Create reusable checkAndShowWelcomeModal() helper

Tested: All dashboard entry points (Get Started, Start Reflection, Play)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

### Step 4: Push to Staging for UAT

```bash
# Push your feature branch
git push origin feature/your-feature-name

# Switch to staging
git checkout staging

# Get latest staging
git pull origin staging

# Merge your feature
git merge feature/your-feature-name

# Push to trigger Vercel deployment
git push origin staging
```

**Vercel will automatically deploy staging** to a preview URL (usually `https://bealigned-v2-git-staging-[username].vercel.app`)

---

### Step 5: UAT Testing on Staging

1. **Wait for Vercel deployment** (1-2 minutes)
   - Check https://vercel.com/dashboard for deployment status

2. **Test on staging environment**
   - Use staging URL
   - Test the feature thoroughly
   - Have stakeholders (Trina, team) review if needed

3. **Fix any issues**
   - If bugs found, make fixes on feature branch
   - Merge to staging again
   - Re-test

---

### Step 6: Create Pull Request to Main

Once staging is verified, create PR to production:

```bash
# From your feature branch
git checkout feature/your-feature-name

# Create PR
gh pr create \
  --base main \
  --head feature/your-feature-name \
  --title "type: Brief description" \
  --body "$(cat <<'EOF'
## Summary
[What this PR does]

## Problem
[What issue this fixes]

## Solution
[How you fixed it]

## Changes Made
- File 1: [changes]
- File 2: [changes]

## Testing
- ✅ Tested locally
- ✅ Tested on staging
- ✅ Verified by [stakeholder]

## Test Plan
- [ ] Test case 1
- [ ] Test case 2
- [ ] Test case 3

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

**Or via GitHub UI:**
1. Go to https://github.com/ksmotomann/bealigned_v2
2. Click "Pull requests" → "New pull request"
3. Base: `main`, Compare: `feature/your-feature-name`
4. Fill in title and description
5. Click "Create pull request"

---

### Step 7: Code Review & Approval

1. **Request review** from team member
2. **Address feedback** if needed
3. **Get approval** before merging

---

### Step 8: Deploy to Production

After PR is approved:

```bash
# Merge via GitHub UI (recommended) or CLI
gh pr merge [PR_NUMBER] --squash

# Or manually:
git checkout main
git pull origin main
git merge feature/your-feature-name
git push origin main
```

**Vercel automatically deploys main** to https://bealigned.com

---

### Step 9: Sync Staging with Main

Keep staging up-to-date with production:

```bash
git checkout staging
git merge main
git push origin staging
```

---

### Step 10: Cleanup

Delete feature branch after merge:

```bash
# Delete local branch
git branch -d feature/your-feature-name

# Delete remote branch
git push origin --delete feature/your-feature-name
```

---

## Quick Reference Commands

### Daily Start
```bash
git checkout staging
git pull origin staging
git checkout -b feature/my-new-feature
```

### Commit & Push to Staging
```bash
git add [files]
git commit -m "type: description"
git push origin feature/my-new-feature
git checkout staging
git merge feature/my-new-feature
git push origin staging
```

### Create PR
```bash
gh pr create --base main --head feature/my-new-feature
```

### After Merge
```bash
git checkout staging
git merge main
git push origin staging
git branch -d feature/my-new-feature
git push origin --delete feature/my-new-feature
```

---

## Environment URLs

- **Production:** https://bealigned.com (from `main`)
- **Staging:** https://bealigned-v2-git-staging-[username].vercel.app (from `staging`)
- **Local:** http://localhost:8081 (from local dev)

---

## Git Remote Setup

Ensure your git remote is configured correctly:

```bash
# Check current remotes
git remote -v

# Should show:
# origin  https://github.com/ksmotomann/bealigned_v2.git (fetch)
# origin  https://github.com/ksmotomann/bealigned_v2.git (push)

# If not, fix it:
git remote remove origin  # Remove incorrect remote
git remote add origin https://github.com/ksmotomann/bealigned_v2.git
```

---

## Best Practices

### DO ✅
- ✅ Always pull before pushing
- ✅ Test locally before pushing to staging
- ✅ Write clear commit messages
- ✅ Keep feature branches focused (one feature per branch)
- ✅ Delete branches after merging
- ✅ Use descriptive branch names
- ✅ Test on staging before creating PR to main

### DON'T ❌
- ❌ Force push to `main` or `staging`
- ❌ Commit directly to `main`
- ❌ Push without testing
- ❌ Use vague commit messages ("fixed stuff", "updates")
- ❌ Include unrelated changes in one commit
- ❌ Skip staging and push directly to main

---

## Troubleshooting

### "Failed to push" - Branch Out of Sync
```bash
# Pull latest changes first
git pull origin staging

# If there are conflicts, resolve them, then:
git add [resolved files]
git commit -m "merge: Resolve conflicts"
git push origin staging
```

### "Merge Conflict"
```bash
# 1. Open conflicted files
# 2. Look for <<<<<<< HEAD markers
# 3. Resolve conflicts manually
# 4. Remove conflict markers
# 5. Add and commit:
git add [resolved files]
git commit -m "merge: Resolve merge conflicts"
```

### "Can't Switch Branches - Uncommitted Changes"
```bash
# Option 1: Commit changes
git add .
git commit -m "wip: Work in progress"

# Option 2: Stash changes
git stash
git checkout other-branch
git stash pop  # When you come back
```

---

## Example Workflow (Complete)

This example shows the complete workflow for adding a new feature:

```bash
# 1. Start from staging
git checkout staging
git pull origin staging

# 2. Create feature branch
git checkout -b feature/add-password-reset

# 3. Make changes (write code, test locally)
# ... write code ...

# 4. Commit changes
git add app/(auth)/forgot-password.tsx app/(auth)/reset-password.tsx
git commit -m "feat: Add password reset flow

- Create forgot-password screen
- Create reset-password screen
- Add 'Forgot Password?' link to login

Tested locally with all entry points

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"

# 5. Push to staging
git push origin feature/add-password-reset
git checkout staging
git merge feature/add-password-reset
git push origin staging

# 6. Test on staging (wait for Vercel deployment)
# ... verify feature works on staging URL ...

# 7. Create PR
gh pr create --base main --head feature/add-password-reset

# 8. After approval, merge to main
gh pr merge [PR_NUMBER] --squash

# 9. Sync staging with main
git checkout staging
git merge main
git push origin staging

# 10. Cleanup
git branch -d feature/add-password-reset
git push origin --delete feature/add-password-reset
```

---

## Questions?

- Check this document first
- Ask in team chat
- Review recent PRs for examples: https://github.com/ksmotomann/bealigned_v2/pulls

---

**Last Updated:** January 24, 2026
**Maintained By:** Development Team
