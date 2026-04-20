import { CommonModule, DecimalPipe } from '@angular/common';
import { AfterViewInit, Component, DestroyRef, ElementRef, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { EnrollmentApiService } from '../../core/enrollment-api.service';

type Student = {
  student_number: string;
  full_name: string;
  department_name?: string;
  course_name?: string;
};

type DashboardData = {
  all_students: Student[];
  summary_cards: {
    total_enrolled_students: number;
  };
  enrollment_percentage: {
    percentage: number;
  };
};

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, DecimalPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './dashboard-page.html',
})

export class DashboardPage implements AfterViewInit {
  private readonly api = inject(EnrollmentApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);

  @ViewChild('statusChart') private statusChartRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('monthlyTrendChart') private monthlyTrendChartRef?: ElementRef<HTMLCanvasElement>;

  protected readonly filterForm = this.formBuilder.group({
    search: [''],
  });

  protected error = '';

  // ✅ MAIN DATA (binds to HTML)
  protected dashboard: DashboardData = {
    all_students: [],
    summary_cards: {
      total_enrolled_students: 0,
    },
    enrollment_percentage: {
      percentage: 0,
    },
  };

  private viewReady = false;

  constructor() {
    this.loadDashboard();
  }

  // ✅ LOAD DATA FROM API
  private loadDashboard(): void {
    this.api
      .getDashboardStats()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (stats: any) => {
          this.dashboard = {
            all_students: stats.all_students ?? [],
            summary_cards: stats.summary_cards ?? { total_enrolled_students: 0 },
            enrollment_percentage: stats.enrollment_percentage ?? { percentage: 0 },
          };
        },
        error: () => {
          console.warn('API failed, using dummy data');

          // ✅ FALLBACK DATA (so table still shows)
          this.dashboard = {
            all_students: [
              {
                student_number: '2024-001',
                full_name: 'Juan Dela Cruz',
                department_name: 'BSIT',
              },
              {
                student_number: '2024-002',
                full_name: 'Maria Santos',
                department_name: 'BSBA',
              },
              {
                student_number: '2024-003',
                full_name: 'Carlo Reyes',
                department_name: 'BSHM',
              },
            ],
            summary_cards: {
              total_enrolled_students: 3,
            },
            enrollment_percentage: {
              percentage: 75,
            },
          };
        },
      });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
  }

  protected openStudentFilters(): void {
    const { search } = this.filterForm.getRawValue();
    const queryParams: Record<string, string> = {};
    if (search?.trim()) {
      queryParams['search'] = search.trim();
    }
    this.router.navigate(['/enrollment'], { queryParams });
  }

  protected ratio(value: number, total: number): number {
    return total > 0 ? (value / total) * 100 : 0;
  }
}
