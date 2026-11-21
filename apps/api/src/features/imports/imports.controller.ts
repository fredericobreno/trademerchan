import {
  Controller,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_IMPORT_BYTES } from 'shared';
import { PrismaService } from '../../core/database/prisma.service.js';
import { AppError } from '../../core/graphql/errors.js';
import { AccessService } from '../auth/access.service.js';
import { ImportsService } from './imports.service.js';

type UploadedSpreadsheet = {
  buffer: Buffer;
  size: number;
  originalname: string;
};

const STATUS: Record<string, number> = {
  UNAUTHENTICATED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
};

/**
 * POST /imports (multipart, field `file`): REST instead of GraphQL upload, so
 * no extra dependency nor the CSRF preflight header. Same auth as GraphQL:
 * ADMIN (or SUPER_ADMIN) in the company context, checked in the transaction.
 */
@Controller('imports')
export class ImportsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly imports: ImportsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_BYTES } }),
  )
  async upload(
    @UploadedFile() file: UploadedSpreadsheet | undefined,
    @Headers('authorization') authorization?: string,
  ) {
    try {
      return await this.prisma.transaction(async () => {
        const bearer = authorization?.startsWith('Bearer ')
          ? authorization.slice(7)
          : undefined;
        await this.access.authenticate(bearer, { type: 'company' });
        if (!file) {
          throw new HttpException(
            { message: 'Envie a planilha no campo "file".' },
            HttpStatus.BAD_REQUEST,
          );
        }
        if (!file.originalname.toLowerCase().endsWith('.xlsx')) {
          throw new HttpException(
            { message: 'Envie um arquivo .xlsx.' },
            HttpStatus.BAD_REQUEST,
          );
        }
        return this.imports.run(file.buffer);
      });
    } catch (error) {
      if (error instanceof AppError) {
        const code = String(error.extensions.code);
        throw new HttpException(
          { message: error.message, code },
          STATUS[code] ?? HttpStatus.BAD_REQUEST,
        );
      }
      throw error;
    }
  }
}
