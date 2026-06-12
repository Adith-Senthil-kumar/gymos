import { useEffect, useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import { setDbErrorListener } from '@/utils/dbSafe';

/**
 * Global toast for failed DB writes. Mounted once in App.tsx; any
 * `safeWrite()` rejection anywhere in the app surfaces here.
 */
export function DbErrorSnackbar() {
  const t = useAppTheme();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setDbErrorListener(setMessage);
    return () => setDbErrorListener(null);
  }, []);

  return (
    <Portal>
      <Snackbar
        visible={message != null}
        onDismiss={() => setMessage(null)}
        duration={4000}
        style={{ backgroundColor: t.colors.danger }}
      >
        {message ?? ''}
      </Snackbar>
    </Portal>
  );
}
