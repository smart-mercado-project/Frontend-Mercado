import { LegalDocumentView } from '@/components/ui/legal/LegalDocumentView';
import { PRIVACY_POLICY } from '@/content/legal';

export default function PrivacyPolicyScreen() {
  // Reachable from sign-up, where there is no session to go back to.
  return <LegalDocumentView document={PRIVACY_POLICY} fallback="/login" />;
}
