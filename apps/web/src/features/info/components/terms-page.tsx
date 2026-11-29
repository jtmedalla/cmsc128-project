import { Link } from '@tanstack/react-router';
import { LegalPage, LegalSection } from './legal-page';

const link = 'font-medium underline underline-offset-4';

export function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated="November 30, 2026">
      <LegalSection title="1. Acceptance of Terms">
        <p>
          These Terms of Use govern access to and use of the Miagao Incident
          Gateway for Operations ("MIGO"), operated by the Municipal Disaster
          Risk Reduction and Management Office of Miagao ("MDRRMO", "we", "us"
          or "our"). By using MIGO through Facebook Messenger or this website,
          you agree to these Terms.
        </p>
      </LegalSection>

      <LegalSection title="2. Description of the Service">
        <p>
          MIGO allows residents to report incidents to the MDRRMO, track the
          status of their reports, and receive advisories. Reports are verified
          by MDRRMO personnel, ordinarily by calling the reporter, before any
          response is dispatched.
        </p>
      </LegalSection>

      <LegalSection title="3. Emergencies">
        <p>
          MIGO does not replace emergency hotlines. Where life or property is at
          immediate risk, call 911 or an agency listed on the{' '}
          <Link to="/info/hotlines" className={link}>
            Emergency Hotlines
          </Link>{' '}
          page.
        </p>
      </LegalSection>

      <LegalSection title="4. Acceptable Use">
        <p>
          You agree to provide information that is true and accurate to the best
          of your knowledge. You may report on behalf of another person. You
          shall not:
        </p>
        <ul>
          <li>submit false, misleading or prank reports;</li>
          <li>send threatening, abusive or unlawful content; or</li>
          <li>interfere with or disrupt the operation of MIGO.</li>
        </ul>
        <p>
          Violations may be referred to the proper authorities for appropriate
          action under applicable laws.
        </p>
      </LegalSection>

      <LegalSection title="5. Use of Submitted Information">
        <p>
          You authorize the MDRRMO to use information you submit to respond to
          incidents, refer them to partner agencies, and maintain official
          records, as described in the{' '}
          <Link to="/privacy" className={link}>
            Privacy Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="6. Advisories">
        <p>
          The MDRRMO may send advisories and surveys concerning hazards in your
          area. You may request to stop receiving them at any time.
        </p>
      </LegalSection>

      <LegalSection title="7. Third-Party Services">
        <p>
          Use of MIGO through Facebook Messenger is also subject to the terms
          and policies of Meta Platforms, Inc.
        </p>
      </LegalSection>

      <LegalSection title="8. Disclaimer of Warranties">
        <p>
          MIGO is provided on an "as is" and "as available" basis. The MDRRMO
          does not guarantee uninterrupted availability, particularly during
          power or network outages, nor any particular response time.
          Automatically classified report details may contain errors and are
          subject to review by MDRRMO personnel.
        </p>
      </LegalSection>

      <LegalSection title="9. Limitation of Liability">
        <p>
          To the fullest extent permitted by law, the MDRRMO and the Municipal
          Government of Miagao shall not be liable for any loss or damage
          arising from the use of, or inability to use, MIGO.
        </p>
      </LegalSection>

      <LegalSection title="10. Governing Law">
        <p>
          These Terms are governed by the laws of the Republic of the
          Philippines.
        </p>
      </LegalSection>

      <LegalSection title="11. Changes to These Terms">
        <p>
          We may amend these Terms. The date above indicates the latest
          revision. Continued use of MIGO constitutes acceptance of the amended
          Terms.
        </p>
      </LegalSection>

      <LegalSection title="12. Contact Us">
        <p>
          Questions regarding these Terms may be directed to the MDRRMO through
          the details on the{' '}
          <Link to="/info" className={link}>
            Office Information
          </Link>{' '}
          page.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
