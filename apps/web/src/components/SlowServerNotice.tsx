import { useEffect, useState } from 'react';
import { onSlowResponse } from '@/lib/api';

export function SlowServerNotice() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    onSlowResponse(setSlow);
    return () => onSlowResponse(() => {});
  }, []);

  return (
    <p role="status" className="fixed inset-x-0 bottom-0 z-10 empty:hidden">
      {slow && (
        <span className="block bg-amber-100 p-3 text-center text-sm text-amber-900">
          O servidor está acordando. A primeira resposta pode levar até um minuto.
        </span>
      )}
    </p>
  );
}
