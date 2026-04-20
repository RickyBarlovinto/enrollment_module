# Enrollment Module - Common Issues & Solutions

## Frontend Issues (Angular)

### Issue 1: Module Not Found Errors
**Error**: `Cannot find module '@angular/...'`

**Solution**:
```bash
cd enrollment_module
npm install
# or
npm install --legacy-peer-deps
```

### Issue 2: Component Not Rendering
**Symptom**: Component selector not displaying content

**Checklist**:
- [ ] Component has `standalone: true`
- [ ] Component is imported in parent component's imports array
- [ ] Component selector is used correctly in parent template
- [ ] templateUrl path is correct (relative to component file)

**Example**:
```typescript
@Component({
  selector: 'app-enrollment-records',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule],  // ← Must be included
  templateUrl: './enrollment-records.component.html',      // ← Correct path
  styleUrls: ['./enrollment-records.component.css']
})
```

### Issue 3: ngModel Not Working
**Error**: `Can't bind to 'ngModel' since it isn't a known property`

**Solution**: Import `FormsModule` in component
```typescript
import { FormsModule } from '@angular/forms';

@Component({
  standalone: true,
  imports: [FormsModule]  // ← Add this
})
```

### Issue 4: HTTP 404 Errors
**Error**: `GET http://localhost:8000/api/enrollment-records 404`

**Checklist**:
- [ ] Laravel server is running on port 8000
- [ ] Route exists in `enrollment_api/routes/api.php`
- [ ] Controller exists and method is public
- [ ] Route uses correct HTTP method (GET, POST, etc.)

**Debug**:
```bash
# Test API endpoint directly
curl http://localhost:8000/api/enrollment-records

# Or use Postman/Insomnia
```

### Issue 5: CORS Errors
**Error**: `Access to XMLHttpRequest blocked by CORS policy`

**Solution**:
```php
// In enrollment_api/config/cors.php
'allowed_origins' => ['http://localhost:4200'],
'allowed_methods' => ['*'],
'allowed_headers' => ['*'],
```

Then restart Laravel:
```bash
php artisan serve
```

### Issue 6: Blank Page or No Data
**Symptom**: Component loads but shows no records

**Debug Steps**:
1. Open browser DevTools (F12)
2. Check Network tab for API calls
3. Check Console for errors
4. Verify API response format matches model interface

**Fix Template**:
```typescript
ngOnInit() {
  this.loading = true;
  this.studentService.getStudents().subscribe({
    next: (response) => {
      console.log('Response:', response);  // ← Debug log
      this.studentRecords = response.data || response;
      this.loading = false;
    },
    error: (err) => {
      console.error('Error:', err);  // ← Log error
      this.error = 'Failed to load data';
      this.loading = false;
    }
  });
}
```

### Issue 7: Styling Not Applied
**Symptom**: CSS file created but styles not showing

**Solution**:
```bash
# Clear Angular cache
rm -rf .angular
npm start
```

**Or**:
```typescript
// Ensure styleUrls is array, not string
@Component({
  styleUrls: ['./component.component.css']  // ← Array
})
```

## Backend Issues (Laravel)

### Issue 1: Database Connection Failed
**Error**: `SQLSTATE[HY000]: General error: 1030 ...`

**Solution**:
1. Check `.env` file database credentials
2. Ensure database exists:
   ```bash
   # Create database
   mysql -u root -p -e "CREATE DATABASE enrollment_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```
3. Run migrations:
   ```bash
   php artisan migrate
   ```

### Issue 2: Column Not Found
**Error**: `SQLSTATE[42S22]: Column not found`

**Solution**:
```bash
# Create new migration for missing column
php artisan make:migration add_missing_column_to_students_table

# In migration file, add:
Schema::table('students', function (Blueprint $table) {
    $table->string('missing_column')->nullable();
});

# Run migration
php artisan migrate
```

### Issue 3: Route Not Found (404)
**Error**: `Route [api.endpoint] not defined` or HTTP 404

**Solution**:
```bash
# List all routes
php artisan route:list | grep api

# Check if route is registered
php artisan route:list --path=api
```

### Issue 4: Authentication Issues
**Error**: `Unauthorized` or 401 response

**Solution**:
```php
// Ensure route is within auth:sanctum middleware
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/endpoint', [Controller::class, 'method']);
});
```

Create/refresh token:
```bash
php artisan tinker
# Then:
$user = User::first();
$token = $user->createToken('token-name')->plainTextToken;
echo $token;
```

### Issue 5: Model Not Found
**Error**: `ModelNotFoundException` or `Class not found`

**Checklist**:
- [ ] Model file exists in `app/Models/`
- [ ] Model class name matches file name
- [ ] Model is properly imported in controller
- [ ] Database table exists and matches model name (lowercase, plural)

**Fix**:
```php
// Use full namespace
use App\Models\Student;

// Or ensure it's imported
```

### Issue 6: Validation Errors
**Error**: `ValidationException` or 422 response

**Debug**:
```php
// Check validation errors in response
$response = json_decode($response->getBody());
foreach ($response->errors as $field => $messages) {
    echo "$field: " . implode(', ', $messages);
}
```

**Verify Rules**:
```php
// In Controller:
$validated = $request->validate([
    'name' => 'required|string|max:255',
    'email' => 'required|email|unique:users',
]);
```

### Issue 7: Mass Assignment Error
**Error**: `Add [attribute] to fillable property to allow mass assignment`

**Solution**:
```php
// In Model:
protected $fillable = ['name', 'email', 'phone', ...];
```

## Database Issues

### Issue 1: Migration Rollback
**Problem**: Need to undo migrations

**Solution**:
```bash
# Rollback one batch
php artisan migrate:rollback

# Rollback all migrations
php artisan migrate:reset

# Rollback and re-run
php artisan migrate:refresh

# Rollback with seeding
php artisan migrate:refresh --seed
```

### Issue 2: Seed Data Not Inserted
**Error**: No error but data not in database

**Solution**:
```bash
# Run seeder directly
php artisan db:seed

# Or run specific seeder
php artisan db:seed --class=StudentSeeder
```

**Verify**:
```bash
# Check database
mysql -u root -p enrollment_db
> SELECT COUNT(*) FROM students;
```

### Issue 3: Foreign Key Constraint Error
**Error**: `Integrity constraint violation: 1452 Cannot add or update a child row`

**Cause**: Parent record doesn't exist

**Solution**:
1. Ensure parent data exists before inserting child data
2. Order seeders correctly
3. Check foreign key constraints:
   ```bash
   php artisan migrate:refresh --seed
   ```

## Common API Response Issues

### Issue 1: Wrong Response Format
**Frontend expects**: `{ data: [] }`
**API returns**: `[]`

**Solution** - Check StudentResource:
```php
// app/Http/Resources/StudentResource.php
public function toArray($request)
{
    return [
        'id' => $this->id,
        'name' => $this->full_name,
        // ... other fields
    ];
}

// In Controller - wrap collection
return StudentResource::collection($students);
```

### Issue 2: Missing Fields in Response
**Symptom**: Component shows undefined fields

**Solution**:
```typescript
// Ensure all fields are returned by StudentResource
console.log(response);  // ← Check what fields are present
```

### Issue 3: Pagination Issues
**Error**: `Call to undefined method`

**Solution**:
```php
// In controller - use proper pagination
$students = Student::paginate(15);

// Return paginated resource
return StudentResource::collection($students);
```

## Performance Issues

### Issue 1: Slow API Responses
**Symptom**: API takes >2 seconds to respond

**Solution**:
```php
// Add indexes to frequently queried columns
Schema::table('students', function (Blueprint $table) {
    $table->index('student_number');
    $table->index('student_type');
    $table->index('status');
});

// Use eager loading to avoid N+1 queries
$students = Student::with('program', 'section', 'enrollments')->get();
```

### Issue 2: Large Uninitialized Data Load
**Symptom**: Page is slow on initial load

**Solution**:
```typescript
// Implement pagination in service
getStudents(page: number = 1, limit: number = 20) {
  return this.http.get(`${this.apiUrl}/enrollment-records`, {
    params: new HttpParams()
      .set('page', page)
      .set('limit', limit)
  });
}
```

## Quick Debugging Commands

```bash
# Backend (Laravel)
php artisan tinker                          # Interactive shell
php artisan route:list                      # List all routes
php artisan cache:clear                     # Clear cache
php artisan config:cache                    # Cache config
php artisan migrate:status                  # Migration status

# Frontend (Angular)
ng serve --poll=2000                        # Enable polling
ng serve --source-map                       # Keep source maps
npm run build                               # Production build
```

## How to Report Bugs

1. **Reproduce the issue** with exact steps
2. **Check console for errors** (F12 in browser)
3. **Collect logs**:
   - Browser console errors
   - Network tab responses
   - Laravel log file: `enrollment_api/storage/logs/laravel.log`
4. **Provide context**:
   - What were you trying to do?
   - What happened instead?
   - What did you expect to happen?

## Testing Endpoints

### Using cURL
```bash
# GET request
curl http://localhost:8000/api/enrollment-records

# POST request
curl -X POST http://localhost:8000/api/students/123/enroll-subjects \
  -H "Content-Type: application/json" \
  -d '{"subjects":["CS101"]}'

# With authentication
curl -H "Authorization: Bearer TOKEN" \
  http://localhost:8000/api/endpoint
```

### Using Postman/Insomnia
1. Import collection from project
2. Set base URL: `http://localhost:8000/api`
3. Add Authorization header if needed
4. Test endpoints with sample data

---

**Last Updated**: 2024
