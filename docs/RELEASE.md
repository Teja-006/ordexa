# Release checklist
- [ ] `python -m pytest` passes and `npx tsc --noEmit` shows no errors
- [ ] One full order tested: create, stages, payment, delivery, invoice, report
- [ ] Wrong password, double tap on payment and no-network cases checked
- [ ] Backend deployed with HTTPS; secrets set on the host, not in Git
- [ ] Atlas network access allows the host
- [ ] Backup taken (`python -m app.utils.backup`) and a restore tried on a spare database
- [ ] APK built (`eas build -p android --profile preview`) and installed on the owner's phone
- [ ] Notification received on that phone; one OTA update received
Backup files contain customer data. Keep them private and off GitHub.
