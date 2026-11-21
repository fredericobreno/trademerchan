import { useApolloClient } from '@apollo/client/react';
import { useCallback } from 'react';
import { type CodeEntity, NextCodeDocument } from 'shared/web';

/** Fetches the next free code when a "new" form opens. */
export const useNextCode = (entity: CodeEntity) => {
  const client = useApolloClient();
  return useCallback(async () => {
    const { data } = await client.query({
      query: NextCodeDocument,
      variables: { entity },
      fetchPolicy: 'network-only',
    });
    return data?.nextCode ?? 1;
  }, [client, entity]);
};
