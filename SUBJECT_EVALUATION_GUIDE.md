# Subject Evaluation Component - Implementation Guide

## 📋 Overview

The Subject Evaluation component is a modern, feature-rich modal for managing student subject enrollment. It allows administrators to:

- View available subjects for a specific course and year level
- Validate prerequisites before adding subjects
- Add/drop subjects with real-time unit calculations
- Monitor total units to ensure they don't exceed limits
- See student enrollment history

---

## 🎯 Features

### ✨ Core Functionality
- **Subject Management**: Add or drop subjects from student enrollment
- **Prerequisite Validation**: Automatic checking of subject prerequisites
- **Unit Tracking**: Real-time calculation of total units with max limit warnings
- **Student History**: Display of student's enrollment and subject history
- **Status Tracking**: Color-coded subject status badges (E, CE, INC, F)
- **Responsive Design**: Works seamlessly on all devices

### 🎨 UI/UX Features
- Modern gradient header with student information display
- Tabbed interface for Available vs Enrolled subjects
- Inline prerequisite validation with clear warning messages
- Color-coded badges for different statuses
- Smooth animations and transitions
- Loading states and error handling

### 🔒 Business Rules
- Students cannot enroll in subjects with unmet prerequisites
- Total enrolled units cannot exceed 24 (configurable)
- Prerequisites are automatically validated on component load
- Subjects marked as "INC" or "F" are handled specially
- Transferee students have special TOR status tracking

---

## 📂 File Structure

```
Angular Frontend:
├── models/
│   └── subject-evaluation.model.ts
├── services/
│   └── subject-evaluation.service.ts
├── pipes/
│   └── reduce.pipe.ts
└── components/
    └── subject-evaluation/
        ├── subject-evaluation.component.ts
        ├── subject-evaluation.component.html
        └── subject-evaluation.component.css

Laravel Backend:
└── app/Http/Controllers/Api/
    └── SubjectEvaluationController.php
```

---

## 🔌 Backend API Endpoints

All endpoints are protected by `auth:sanctum` middleware.

### Subject Endpoints

**GET** `/api/subjects/available`
```
Query Parameters:
  - course_id (required): string
  - year_level (required): integer (1-4)

Response:
[
  {
    "id": "uuid",
    "code": "HM101",
    "name": "Introduction to Hospitality",
    "units": 3,
    "prerequisites": ["EN101"],
    "status": "E",
    "semester": 1,
    "isSelected": false
  }
]
```

**POST** `/api/subjects/validate-prerequisites`
```
Request Body:
{
  "student_id": "202600001",
  "subject_code": "HM201"
}

Response:
{
  "subjectCode": "HM201",
  "status": "PASSED",
  "message": "All prerequisites satisfied",
  "canTake": true
}
```

**POST** `/api/subjects/validate-prerequisites-batch`
```
Request Body:
{
  "student_id": "202600001",
  "subject_codes": ["HM101", "HM201", "HM301"]
}

Response:
[
  {
    "subjectCode": "HM101",
    "status": "PASSED",
    "message": "All prerequisites satisfied",
    "canTake": true
  },
  ...
]
```

---

### Student Endpoints

**GET** `/api/students/{studentId}/enrollment-history`
```
Response:
{
  "student_id": "202600001",
  "completed_subjects": [
    {
      "id": "uuid",
      "code": "EN101",
      "name": "English 101",
      "status": "PASSED",
      "grade": 1.5
    }
  ]
}
```

**GET** `/api/students/{studentId}/enrolled-subjects`
```
Query Parameters:
  - semester (required): integer (1-2)

Response:
[
  {
    "id": "enrollment-uuid",
    "code": "HM101",
    "name": "Introduction to Hospitality",
    "units": 3,
    "status": "E",
    "isSelected": false
  }
]
```

**POST** `/api/students/{studentId}/enroll-subjects`
```
Request Body:
{
  "subject_ids": ["subject-uuid-1", "subject-uuid-2"],
  "semester": 1
}

Response:
{
  "message": "Subjects enrolled successfully",
  "count": 2,
  "enrollments": [...]
}
```

**POST** `/api/students/{studentId}/drop-subjects`
```
Request Body:
{
  "enrollment_ids": ["enrollment-uuid-1", "enrollment-uuid-2"]
}

Response:
{
  "message": "Subjects dropped successfully",
  "count": 2
}
```

---

## 🚀 Usage

### Opening the Modal (Using Angular Material Dialog)

```typescript
import { MatDialog } from '@angular/material/dialog';
import { SubjectEvaluationComponent, SubjectEvaluationModalData } from './components/subject-evaluation/subject-evaluation.component';

export class EnrollmentComponent {
  constructor(private dialog: MatDialog) { }

  openSubjectEvaluation(student: StudentInfo) {
    const data: SubjectEvaluationModalData = {
      student: {
        id: student.id,
        name: student.name,
        course: student.course,
        yearLevel: student.yearLevel,
        type: student.type
      },
      semester: 1,
      schoolYear: '2024-2025'
    };

    this.dialog.open(SubjectEvaluationComponent, {
      width: '90%',
      maxWidth: '1400px',
      height: '90vh',
      data: data
    }).afterClosed().subscribe(result => {
      if (result) {
        console.log('Subjects updated:', result);
        // Refresh student data or enrollment table
      }
    });
  }
}
```

### Using Without Dialog (Standalone)

```html
<app-subject-evaluation 
  [data]="modalData">
</app-subject-evaluation>
```

---

## 🎨 Customization

### Change Max Units Limit

Edit `subject-evaluation.component.ts`:
```typescript
maxUnits = 18; // Change from 24 to 18
```

### Change Color Scheme

Edit `subject-evaluation.component.css`:
```css
/* Change primary blue to green */
.modal-header {
  background: linear-gradient(135deg, #28a745 0%, #1e7e34 100%);
}

.btn-primary {
  background-color: #28a745;
}

.btn-primary:hover:not(:disabled) {
  background-color: #1e7e34;
}
```

### Add New Columns to Table

1. Edit `subject-evaluation.component.html` - add `<th>` in `<thead>` and `<td>` in `<tbody>`
2. Edit `subject-evaluation.component.css` - add column width class
3. Update `Subject` model if new data needed

Example:
```html
<th class="col-instructor">Instructor</th>
<td class="col-instructor">{{ subject.instructor }}</td>
```

---

## 🔄 Data Flow

```
1. Component Loads
   ↓
2. Load Available Subjects
   ↓
3. Load Enrolled Subjects
   ↓
4. Validate All Prerequisites
   ↓
5. Render Tables with Status
   ↓
6. User Selects Subjects & Clicks "Add"
   ↓
7. Validate Total Units
   ↓
8. POST to /enroll-subjects API
   ↓
9. Update UI & Close Modal (success)
```

---

## ⚠️ Error Handling

The component handles these error scenarios:

1. **API Errors**: Displays error message in alert box
2. **Prerequisite Issues**: Disables checkbox with warning tooltip
3. **Unit Exceeding Limit**: Disables "Add" button with warning
4. **Empty Selection**: Shows validation message
5. **Drop Confirmation**: Asks user to confirm before dropping

---

## 📊 Status Badges

| Status | Color | Meaning |
|--------|-------|---------|
| E | Green | Enrolled / Eligible |
| CE | Blue | Credited (from transfer) |
| INC | Yellow | Incomplete |
| F | Red | Failed |

---

## 🧪 Testing

### Test Cases

1. **Adding Subjects**
   - Select subjects without prerequisites ✓
   - Verify total units calculation ✓
   - Exceed max units (should disable button) ✓

2. **Prerequisites**
   - Subject with unmet prerequisites (should be disabled) ✓
   - Subject with met prerequisites (should be enabled) ✓

3. **Dropping Subjects**
   - Drop enrolled subject ✓
   - Verify total units decrease ✓

4. **UI Responsiveness**
   - Test on desktop (1200px+) ✓
   - Test on tablet (768px-1199px) ✓
   - Test on mobile (<768px) ✓

---

## 🔧 Development

### Adding a New Feature

Example: Add "Lock Subject" feature

1. Add field to `Subject` model:
```typescript
isLocked?: boolean;
```

2. Update backend endpoint to return lock status

3. Add UI element in template:
```html
<button *ngIf="subject.isLocked" disabled class="btn-locked">
  🔒 Locked
</button>
```

4. Update component logic to handle locked subjects

---

## 📚 Dependencies

### Angular Packages
- `@angular/common`
- `@angular/forms`
- `@angular/material` (for MatDialog)
- `@angular/platform-browser/animations` (required for Material)

### Installation

```bash
ng add @angular/material
npm install
```

---

## 🐛 Troubleshooting

### Issue: "Cannot find module 'ReducePipe'"
**Solution**: Ensure `ReducePipe` is imported in component imports array

### Issue: API returns 404
**Solution**: Verify API base URL in `SubjectEvaluationService` matches your Laravel server

### Issue: Prerequisites not validating
**Solution**: Check that subject prerequisites are properly set in database with correct relationships

### Issue: Modal not opening
**Solution**: Ensure MatDialog is installed and imported in your app module

---

## 🚀 Performance Tips

1. **Use OnPush Change Detection** for large subject lists:
```typescript
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush
})
```

2. **Implement Virtual Scrolling** for 100+ subjects:
```html
<cdk-virtual-scroll-viewport itemSize="50" class="subjects-list">
  <tr *cdkVirtualFor="let subject of subjects">
```

3. **Paginate API Responses** for better performance

---

## 📄 License

This component is part of the Student Enrollment Module system.

---

## 👥 Support

For issues or questions:
1. Check the API endpoint responses
2. Review browser console for errors
3. Check Laravel logs: `storage/logs/laravel.log`
4. Verify database relationships and data

---

Generated: April 2026
Version: 1.0.0
