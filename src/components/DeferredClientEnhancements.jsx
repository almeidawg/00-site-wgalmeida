import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { Toaster } from '@/components/ui/toaster';
import { browserAnalyticsAllowed, filterVercelEvent, subscribeConsent } from '@/lib/wgConsent';

export default function DeferredClientEnhancements() {
  const location = useLocation();
  const [revision, setRevision] = useState(0);
  useEffect(() => subscribeConsent(() => setRevision(value => value + 1)), []);
  // The SDK filter checks each event, including after revocation/unmount.
  const shouldLoadVercelInsights = browserAnalyticsAllowed();
  // Speed Insights is held until pre-consent accumulated metrics are verified.
  return (
    <>
      <Toaster />
      {shouldLoadVercelInsights && <Analytics beforeSend={filterVercelEvent} key={location.pathname + ':' + revision} />}
    </>
  );
}
