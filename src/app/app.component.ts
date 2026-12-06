import { Component } from '@angular/core';

import { ConfigMergerComponent } from './components/config-merger.component';

@Component({
    selector: 'app-root',
    imports: [ConfigMergerComponent],
    templateUrl: './app.component.html',
    styleUrls: []
})
export class AppComponent {
  title = 'yaml-config-merger-tool';
}