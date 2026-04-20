# Student Enrollment Module - Quick Start Guide

## Overview
This is a full-stack Student Enrollment System built with:
- **Frontend**: Angular 17+ (Standalone Components)
- **Backend**: Laravel 11
- **Database**: MySQL/PostgreSQL
- **API**: RESTful with Sanctum Authentication

## Project Structure

```
Enrollment_Module/
├── enrollment_api/          # Laravel Backend
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/Api/
│   │   │   │   ├── StudentController.php
│   │   │   │   ├── SubjectEvaluationController.php
│   │   │   │   └── EnrollmentSummaryController.php
│   │   │   └── Resources/
│   │   │       └── StudentResource.php
│   │   └── Models/
│   └── routes/
│       └── api.php
│
└── enrollment_module/        # Angular Frontend
    ├── src/
    │   ├── app/
    │   │   ├── models/
    │   │   ├── services/
    │   │   ├── components/
    │   │   │   ├── enrollment-records/
    │   │   │   ├── enrollment-summary/
    │   │   │   ├── subject-evaluation/
    │   │   │   └── evaluation-subject-modal/
    │   │   └── pipes/
    │   └── styles.scss
```

## Installation & Setup

### 1. Backend Setup (Laravel)

```bash
cd enrollment_api

# Install dependencies
composer install

# Copy environment file
cp .env.example .env

# Generate application key
php artisan key:generate

# Create database
php artisan migrate

# (Optional) Seed test data
php artisan db:seed

# Start Laravel development server
php artisan serve
# Server runs on: http://localhost:8000
```

### 2. Frontend Setup (Angular)

```bash
cd enrollment_module

# Install dependencies
npm install

# Start Angular development server
npm start
# or
ng serve

# Application runs on: http://localhost:4200
```

## API Base Configuration

The frontend is configured to communicate with the Laravel API at:
```
http://localhost:8000/api
```

**File**: `enrollment_module/src/app/services/student.service.ts`
```typescript
private apiUrl = 'http://localhost:8000/api';
```

## Available Screens

### 1. Enrollment Records (View-Only Table)
**Route**: `/enrollment-records`
**Component**: `EnrollmentRecordsComponent`

Features:
- Display all enrolled students in a clean table format
- Search by Student ID or Name
- Filter by Student Type (New, Old, Transferee)
- Filter by Enrollment Status (Enrolled, Pending)
- Summary cards showing totals
- View/Edit/Delete actions per student

**Sample Request**:
```
GET http://localhost:8000/api/enrollment-records
?search=STU001&type=New&enrollmentStatus=Enrolled
```

### 2. Enrollment Summary (Final Review Screen)
**Route**: `/enrollment-summary/:studentId`
**Component**: `EnrollmentSummaryComponent`

Features:
- Display student information card
- Show selected subjects for enrollment
- Display warning system (incomplete/failed subjects, unit limits, etc.)
- Calculate total units (Enrolled & Credited separately)
- Remove individual subjects or bulk remove
- Save as draft or finalize enrollment
- Unit limit validation (max 24 units)

**Sample Request**:
```
GET http://localhost:8000/api/students/:studentId/enrollment-summary?semester=1
```

### 3. Subject Evaluation Modal
**Component**: `SubjectEvaluationComponent`

Features:
- List available subjects with filtering
- Prerequisite validation per subject
- Unit calculations with warnings
- Batch enrollment/drop operations
- Status tracking (E=Enrolled, CE=Credited, INC=Incomplete, F=Failed)

**Sample Request**:
```
POST http://localhost:8000/api/students/:studentId/subjects/validate-prerequisites
{
  "subjects": ["CS101", "MATH201"]
}
```

## Database Models

### Key Models
- **Student**: `student_number`, `full_name`, `program_id`, `section_id`, `year_level`, `student_type`, `status`
- **Subject**: `code`, `name`, `units`, `prerequisites`
- **Enrollment**: `student_id`, `subject_id`, `semester`, `grade`, `status`
- **StudentSubject**: `student_id`, `subject_id`, `grade`, `status`
- **Evaluation**: `student_id`, `subject_id`, `grade`, `remarks`

## API Endpoints

### Enrollment Records
```
GET    /api/enrollment-records              - List all records
GET    /api/enrollment-records/:id          - Get single record
PUT    /api/enrollment-records/:id          - Update record
DELETE /api/enrollment-records/:id          - Delete record
```

### Subject Evaluation
```
POST   /api/students/:id/subjects/validate  - Validate prerequisites
POST   /api/students/:id/enroll-subjects    - Enroll in subjects
POST   /api/students/:id/drop-subjects      - Drop subjects
GET    /api/students/:id/enrolled-subjects  - Get enrolled subjects
```

### Enrollment Summary
```
GET    /api/students/:id/enrollment-summary         - Get summary
POST   /api/students/:id/validate-enrollment        - Validate enrollment
POST   /api/students/:id/save-draft-enrollment      - Save draft
POST   /api/students/:id/finalize-enrollment        - Finalize enrollment
POST   /api/students/:id/enrollment-warnings        - Get warnings
DELETE /api/students/:id/enrollment-subjects/:eid   - Remove subject
POST   /api/students/:id/remove-subjects            - Bulk remove
```

## Styling & Design

### Design Philosophy
- **Clean & Minimal**: White backgrounds, subtle borders
- **Professional**: Sans-serif fonts, proper spacing and alignment
- **Responsive**: Mobile-first approach with breakpoints at 1024px, 768px, 480px
- **Accessible**: Clear color contrast, readable typography

### Color Scheme
- **Primary**: `#007bff` (Blue) - Main actions, links
- **Success**: `#d4edda` (Light Green) - Enrolled/Completed status
- **Warning**: `#fff3cd` (Light Yellow) - Warnings, Incomplete status
- **Error**: `#f8d7da` (Light Red) - Errors, Failed status
- **Neutral**: `#f8f9fa` (Light Gray) - Backgrounds, dividers

### Typography
- **Headers**: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif
- **Font Sizes**: 2rem (h1), 1.25rem (h3), 0.95rem (body), 0.85rem (small)
- **Font Weights**: 600 (bold), 500 (medium), 400 (regular)

## Running Tests

### Backend (Laravel)
```bash
cd enrollment_api

# Run all tests
./vendor/bin/pest

# Run specific test
./vendor/bin/pest tests/Feature/StudentControllerTest.php

# Run with coverage
./vendor/bin/pest --coverage
```

### Frontend (Angular)
```bash
cd enrollment_module

# Run unit tests
ng test

# Run with coverage
ng test --no-watch --code-coverage

# Run e2e tests
ng e2e
```

## Troubleshooting

### CORS Issues
If you get CORS errors, ensure:
1. Laravel CORS config is set correctly in `config/cors.php`
2. Frontend API URL matches the Laravel server

**Fix**:
```php
// config/cors.php
'allowed_origins' => ['http://localhost:4200'],
```

### Database Connection
If migrations fail:
1. Check `.env` file database credentials
2. Ensure database is created
3. Run migrations: `php artisan migrate`

### Module Not Found Errors
If you get module import errors in Angular:
1. Ensure `standalone: true` in component decorators
2. Import required modules in component imports array
3. Check file paths are correct

### API Endpoints Not Found
If 404 errors occur:
1. Verify routes are registered in `routes/api.php`
2. Check route names and HTTP methods match
3. Ensure API prefix is correct: `/api/`

## Performance Tips

1. **Database**: Add indexes on frequently queried columns
   ```sql
   CREATE INDEX idx_student_number ON students(student_number);
   CREATE INDEX idx_student_type ON students(student_type);
   ```

2. **Frontend**: Use trackBy function in *ngFor
   ```typescript
   trackByFn(index: number, item: any) { return item.id; }
   ```

3. **API**: Implement pagination for large datasets
   ```
   GET /api/enrollment-records?page=1&limit=50
   ```

## Development Notes

### Key Services
- **StudentService**: Handles all student record operations
- **SubjectEvaluationService**: Manages subject validation and enrollment
- **EnrollmentSummaryService**: Manages final enrollment workflow

### Important Patterns
- All HTTP calls return Observables (no automatic subscription management)
- Services use HttpParams for query parameters
- Components handle subscription cleanup in ngOnDestroy
- Error handling implemented with try-catch and error callbacks

### Code Style
- TypeScript strict mode enabled
- Use interfaces for all data models
- Standalone components only (no NgModules)
- Reactive programming with RxJS observables

## Support & Documentation

For more detailed information:
- **Angular Docs**: https://angular.io/docs
- **Laravel Docs**: https://laravel.com/docs
- **RxJS Docs**: https://rxjs.dev

---

**Last Updated**: 2024
**Version**: 1.0.0
