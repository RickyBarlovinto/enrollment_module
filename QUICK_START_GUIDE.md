# Quick Start Guide - Enrollment Records System

## 🚀 Quick Integration

### 1. Import Components in Your App Module

```typescript
// app.component.ts or app.module.ts
import { EnrollmentRecordsComponent } from './components/enrollment-records/enrollment-records.component';
import { EvaluationSubjectModalComponent } from './components/evaluation-subject-modal/evaluation-subject-modal.component';
import { HttpClientModule } from '@angular/common/http';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    HttpClientModule,
    EnrollmentRecordsComponent,
    EvaluationSubjectModalComponent
    // ... other imports
  ],
  template: `<app-enrollment-records></app-enrollment-records>`
})
export class AppComponent { }
```

### 2. Add Route (if using routing)

```typescript
// app.routes.ts or app-routing.module.ts
import { EnrollmentRecordsComponent } from './components/enrollment-records/enrollment-records.component';

export const routes: Routes = [
  {
    path: 'enrollment-records',
    component: EnrollmentRecordsComponent
  }
];
```

### 3. Update API URL in StudentService

```typescript
// src/app/services/student.service.ts
private apiUrl = 'http://localhost:8000/api/enrollment-records';
// Change 'localhost:8000' to your actual Laravel server address
```

---

## 📋 Usage Examples

### Opening the Main Enrollment Records Table

```html
<app-enrollment-records></app-enrollment-records>
```

### Opening the Evaluation Modal (with MatDialog)

```typescript
import { MatDialog } from '@angular/material/dialog';
import { EvaluationSubjectModalComponent, SubjectEvaluation } from './components/evaluation-subject-modal/evaluation-subject-modal.component';

constructor(private dialog: MatDialog) { }

openEvaluationModal(studentId: string, studentName: string) {
  const subjects: SubjectEvaluation[] = [
    { subjectCode: 'HM101', subjectName: 'Intro to Hospitality', units: 3, status: 'E' },
    { subjectCode: 'HM201', subjectName: 'Front Office', units: 3, status: 'E' }
  ];

  this.dialog.open(EvaluationSubjectModalComponent, {
    width: '90%',
    maxWidth: '1200px',
    data: {
      studentId: studentId,
      studentName: studentName,
      subjects: subjects
    }
  }).afterClosed().subscribe(result => {
    if (result) {
      console.log('Evaluation saved:', result);
      // Save to backend
    }
  });
}
```

---

## 🎨 Customization

### Change Color Scheme

Edit `enrollment-records.component.css`:
```css
/* Change primary color from blue */
.summary-card .value {
  color: #28a745; /* Change to green */
}

.add-btn {
  background-color: #28a745; /* Change to green */
}
```

### Modify Table Columns

Edit `enrollment-records.component.html`:
```html
<th>Custom Column</th>
<!-- Add your custom columns -->
<td>{{ record.customField }}</td>
```

### Add New Filters

Edit `enrollment-records.component.ts`:
```typescript
this.filterForm = this.fb.group({
  search: [''],
  type: ['All'],
  academicStatus: ['All'],
  enrollmentStatus: ['All'],
  // Add new filter control
  customFilter: ['All']
});
```

---

## 🔧 Troubleshooting

### Issue: "Module not found" error

**Solution**: Ensure all imports are correct and files are in the right paths:
```
enrollment_module/src/app/
├── models/
│   └── student.model.ts
├── services/
│   └── student.service.ts
└── components/
    ├── enrollment-records/
    └── evaluation-subject-modal/
```

### Issue: API returns 404

**Solution**: Verify the API URL in StudentService:
```typescript
// Make sure this matches your Laravel server
private apiUrl = 'http://localhost:8000/api/enrollment-records';
```

### Issue: CORS errors

**Solution**: Configure CORS in Laravel (`config/cors.php`):
```php
'allowed_origins' => ['http://localhost:4200'], // Your Angular dev server
```

### Issue: No data displays in table

**Solution**: 
1. Check browser console for errors
2. Verify Laravel API is returning data
3. Check StudentService filters are correct
4. Ensure Student records exist in database

---

## 📊 API Response Format

The Laravel API returns data in this format:

```json
{
  "data": [
    {
      "id": "202600001",
      "name": "John Doe",
      "type": "New",
      "course": "BS Hospitality Management",
      "yearLevel": 2,
      "section": "Section A",
      "units": 12,
      "inc": 0,
      "failed": 0,
      "academicStatus": "Regular",
      "torStatus": "N/A",
      "semester": "1st Semester",
      "schoolYear": "2024-2025",
      "enrollmentStatus": "Enrolled"
    }
  ],
  "pagination": {
    "total": 100,
    "per_page": 15,
    "current_page": 1
  }
}
```

---

## 🔐 Authentication

If your API requires authentication:

```typescript
// student.service.ts
getStudents(filters: any = {}): Observable<any> {
  let params = new HttpParams();
  
  // ... existing filter logic ...
  
  const headers = new HttpHeaders({
    'Authorization': `Bearer ${this.getAuthToken()}`
  });

  return this.http.get<any>(this.apiUrl, { params, headers });
}

private getAuthToken(): string {
  // Get token from localStorage or sessionStorage
  return localStorage.getItem('auth_token') || '';
}
```

---

## 📱 Mobile Responsiveness

The components are responsive and work on:
- Desktop (1200px+)
- Tablet (768px - 1199px)
- Mobile (480px - 767px)
- Small Mobile (<480px)

Breakpoints are defined in CSS:
```css
@media (max-width: 768px) { /* Tablet */ }
@media (max-width: 480px) { /* Mobile */ }
```

---

## 🔄 Refresh Data

To manually refresh the enrollment records:

```typescript
// In your component
import { EnrollmentRecordsComponent } from './components/enrollment-records/enrollment-records.component';

@ViewChild(EnrollmentRecordsComponent) recordsComponent!: EnrollmentRecordsComponent;

refreshRecords() {
  this.recordsComponent.loadData();
}
```

---

## 💾 Save Changes

To handle save operations from the evaluation modal:

```typescript
evaluateSubjects(studentId: string) {
  // Fetch subject data
  const subjects = [/* ... */];
  
  this.dialog.open(EvaluationSubjectModalComponent, {
    data: { studentId, studentName: 'John Doe', subjects }
  }).afterClosed().subscribe(result => {
    if (result) {
      // POST to backend
      this.http.post(`/api/students/${studentId}/evaluate`, result)
        .subscribe(() => {
          this.recordsComponent.loadData(); // Refresh table
        });
    }
  });
}
```

---

## 📝 Notes

- Keep the API URL updated for production
- Implement proper error handling for production
- Add authentication headers if your API requires it
- Test with actual data before deploying
- Monitor API performance with large datasets
- Consider implementing pagination for large tables

---

Generated for Student Enrollment Module v1.0
