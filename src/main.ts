import { provideZoneChangeDetection } from "@angular/core";
import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
bootstrapApplication(AppComponent, {providers: [provideZoneChangeDetection()]}).catch(err => {
  console.error(err);
  const root = document.querySelector('app-root');
  if (root) root.textContent = '应用启动失败，请刷新页面或查看浏览器控制台。';
});
