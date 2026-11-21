import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { Authenticated } from '../context/policy.js';
import { requireContext } from '../context/request-context.js';
import { forbidden } from '../graphql/errors.js';
import { StorageService, type UploadKind } from './storage.service.js';

@Resolver()
export class StorageResolver {
  constructor(private readonly storage: StorageService) {}

  @Authenticated()
  @Mutation()
  createUploadUrl(
    @Args('kind') kind: UploadKind,
    @Args('contentType') contentType: string,
  ) {
    const { tenantId } = requireContext();
    if (!tenantId) throw forbidden();
    return this.storage.createUpload(tenantId, kind, contentType);
  }
}
