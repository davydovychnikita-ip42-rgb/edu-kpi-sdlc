import { useEffect, useState } from "react";
import { http } from "../../app/api/http";

type Tracking = { ttn: string | null, status: string };

function DeliveryStatus({ orderId }: { orderId: string }) {
  const [tracking, setTracking] = useState<Tracking | null>(null);

  useEffect(() => {
    http<Tracking>(`/delivery/tracking/${orderId}`).then(setTracking).catch(() => setTracking(null));
  }, [orderId]);

  if (!tracking?.ttn) {
    return null;
  }
  return <p>Доставка: {tracking.status} (ТТН {tracking.ttn}, тестова)</p>;
}

export default DeliveryStatus;
