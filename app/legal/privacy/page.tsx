import { LegalPage } from "@/components/legal/legal-page"
import { SUPPORT_EMAIL } from "@/lib/config"

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy Policy" dates={["Effective Date: 9/1/2025", "Last Updated: 12/26/2026"]}>
<p>
              This Privacy Policy explains how Castd ("we," "us," "our")
              collects, uses, and protects your information when you use our
              mobile application ("App").
            </p>
<section>
              <h2>
                1. Information We Collect
              </h2>
              <div>
                <p>We may collect:</p>
                <ul>
                  <li>
                    <strong>Account Information:</strong> Name, username, email
                    address, profile details.
                  </li>
                  <li>
                    <strong>Usage Information:</strong> Movies you search, lists
                    you create, and in-app activity.
                  </li>
                  <li>
                    <strong>Device Information:</strong> IP address, device
                    type, operating system.
                  </li>
                  <li>
                    <strong>Communications:</strong> Emails or messages you send
                    us.
                  </li>
                </ul>
              </div>
            </section>

            <section>
              <h2>
                2. How We Use Your Information
              </h2>
              <div>
                <p>We use your information to:</p>
                <ul>
                  <li>Provide and improve the App's functionality.</li>
                  <li>
                    Personalize your in-app experience, including showing ads
                    only within the app.
                  </li>
                  <li>
                    Send you service-related emails (account updates, security
                    notices).
                  </li>
                  <li>
                    Send you promotional emails about new features and offers
                    (you may opt out at any time).
                  </li>
                </ul>
              </div>
            </section>

            <section>
              <h2>
                3. Sharing of Information
              </h2>
              <div>
                <p>
                  We do not sell your personal information to third parties. We
                  may share data only with:
                </p>
                <ul>
                  <li>
                    Service providers who help us operate the App (e.g., cloud
                    hosting, analytics).
                  </li>
                  <li>Legal authorities if required by law.</li>
                </ul>
              </div>
            </section>

            <section>
              <h2>
                4. Data Retention
              </h2>
              <p>
                We retain your information as long as you maintain an account.
                You may request deletion of your account and associated data by
                contacting us at <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
              </p>
            </section>

            <section>
              <h2>
                5. Security
              </h2>
              <p>
                We use reasonable safeguards (encryption, access controls) to
                protect your information, but no system is 100% secure.
              </p>
            </section>

            <section>
              <h2>
                6. Your Rights
              </h2>
              <p>
                Depending on your location, you may have rights to access,
                update, or delete your personal information. Contact us at{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> to exercise these rights.
              </p>
            </section>

            <section>
              <h2>
                7. Children's Privacy
              </h2>
              <p>
                We do not knowingly collect data from children under 13. If we
                discover such data, we will delete it immediately.
              </p>
            </section>

            <section>
              <h2>
                8. Changes to This Privacy Policy
              </h2>
              <p>
                We may update this Privacy Policy from time to time. If changes
                are material, we will notify you by email or in-app notice.
              </p>
            </section>

            <section>
              <h2>
                9. Contact Us
              </h2>
              <p>
                If you have questions about this Privacy Policy or your data,
                please contact us at:{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
              </p>
            </section>
    </LegalPage>
  )
}
