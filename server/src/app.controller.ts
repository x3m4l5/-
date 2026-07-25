import { Controller, Get, Res } from '@nestjs/common';
import { AppService } from '@/app.service';
import { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('hello')
  getHello(): { status: string; data: string } {
    return {
      status: 'success',
      data: this.appService.getHello()
    };
  }

  @Get('health')
  getHealth(): { status: string; data: string } {
    return {
      status: 'success',
      data: new Date().toISOString(),
    };
  }

  @Get('download/numerology-files.zip')
  downloadNumerologyFiles(@Res() res: Response) {
    const filePath = path.resolve('/tmp/numerology-files.zip');
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="numerology-files.zip"');
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }

  @Get('download/digital-disk.zip')
  downloadDigitalDisk(@Res() res: Response) {
    const filePath = path.resolve('/tmp/digital-disk.zip');
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="digital-disk.zip"');
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }

  @Get('download/dist-latest.zip')
  downloadDistLatest(@Res() res: Response) {
    const filePath = path.resolve('/tmp/dist-latest.zip');
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="dist-latest.zip"');
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }
}
