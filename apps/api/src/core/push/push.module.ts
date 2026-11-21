import { Global, Module } from '@nestjs/common';
import { WebPushSender } from './web-push.sender.js';

@Global()
@Module({ providers: [WebPushSender], exports: [WebPushSender] })
export class PushModule {}
