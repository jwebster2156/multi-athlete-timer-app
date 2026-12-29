import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { ServerStatusService } from '../services/server-status-service';
import { environment } from '../../environments/environment';

export const serverStatusInterceptor: HttpInterceptorFn = (req, next) => {
  const isApiCall = req.url.startsWith(environment.apiBaseUrl) || req.url.startsWith('/api');
  if (!isApiCall) {
    return next(req);
  }

  const serverStatus = inject(ServerStatusService);
  serverStatus.beginRequest();

  return next(req).pipe(
    finalize(() => serverStatus.endRequest())
  );
};
