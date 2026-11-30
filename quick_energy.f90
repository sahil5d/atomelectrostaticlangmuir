! =============================================================================
! quick_energy.f90 — Minimal 3D Electrostatic Atom Energy Solver in SI Units
! Compile: gfortran -O2 quick_energy.f90 -o quick_energy
! Run:     ./quick_energy [Z] [Ne]
! =============================================================================

module electrostatic_atom
  implicit none
  integer, parameter :: dp = kind(1.0d0)
  real(dp), parameter :: KE_COULOMB = 8.9875517923d9   ! N*m^2/C^2
  real(dp), parameter :: E_CHARGE   = 1.602176634d-19  ! C
  real(dp), parameter :: C_SPEED    = 299792458.0d0    ! m/s
  real(dp), parameter :: M_PROT     = 1.67262192369d-27! kg
  real(dp), parameter :: M_ELEC     = 9.1093837015d-31 ! kg
  real(dp), parameter :: ALPHA      = 0.0072973525693d0
  real(dp), parameter :: KE_E2      = KE_COULOMB * E_CHARGE**2
contains

  pure real(dp) function dist(a, b)
    real(dp), intent(in) :: a(3)
    real(dp), intent(in), optional :: b(3)
    if (present(b)) then
      dist = sqrt(sum((a - b)**2))
    else
      dist = sqrt(sum(a**2))
    end if
  end function dist

  pure real(dp) function cos_half_sq(a, b)
    real(dp), intent(in) :: a(3), b(3)
    cos_half_sq = 0.5d0 * (1.0d0 + dot_product(a, b) / (dist(a) * dist(b)))
  end function cos_half_sq

  pure real(dp) function eval_energy_ev(Z, N, pos)
    integer, intent(in) :: Z, N
    real(dp), intent(in) :: pos(3, N)
    real(dp) :: r(N), f(N), A, mu, s, total_joules, dij
    integer :: i, j

    ! Approximate nuclear mass A = 2*Z (or use exact isotope nucleon count)
    A = 2.0d0 * real(Z, dp)
    mu = (M_ELEC * A * M_PROT) / (M_ELEC + A * M_PROT)

    do i = 1, N
      r(i) = dist(pos(:, i))
    end do

    do i = 1, N
      s = 0.0d0
      do j = 1, N
        if (i /= j) s = s + cos_half_sq(pos(:, i), pos(:, j)) / (1.0d0 + (r(j) / r(i))**4)
      end do
      f(i) = 1.0d0 + tanh(2.0d0 * s)
    end do

    total_joules = 0.0d0
    do i = 1, N
      total_joules = total_joules - (real(Z, dp) * KE_E2) / r(i) &
        + (f(i) * KE_E2 / (ALPHA * C_SPEED * r(i)))**2 / (2.0d0 * mu)
      do j = i + 1, N
        dij = dist(pos(:, i), pos(:, j))
        total_joules = total_joules + (KE_E2 / dij) * &
          (1.0d0 + (3.0d0 / 16.0d0) * ((2.0d0 - cos_half_sq(pos(:, i), pos(:, j))) / (f(i) * f(j)) - 1.0d0))
      end do
    end do

    eval_energy_ev = total_joules / E_CHARGE
  end function eval_energy_ev

  real(dp) function drop_and_relax_3d(nprotons, nelectrons)
    integer, intent(in) :: nprotons, nelectrons
    integer :: Z, N, i, d, step
    real(dp), allocatable :: pos(:, :), vel(:, :), forces(:, :)
    real(dp) :: scale_m, eps, e0, ri, step_scale, damp, u(3)

    Z = max(1, min(6, nprotons))
    N = max(1, min(6, nelectrons))
    allocate(pos(3, N), vel(3, N), forces(3, N))
    scale_m = 5.0d-11
    eps = 1.0d-18
    vel = 0.0d0

    do i = 1, N
      call random_number(u)
      pos(:, i) = (u - 0.5d0) * (0.3d0 + 0.5d0 * real(i, dp)) * scale_m
    end do

    do step = 1, 1000
      e0 = eval_energy_ev(Z, N, pos)
      do i = 1, N
        do d = 1, 3
          pos(d, i) = pos(d, i) + eps
          forces(d, i) = -(eval_energy_ev(Z, N, pos) - e0) / eps
          pos(d, i) = pos(d, i) - eps
        end do
      end do

      do i = 1, N
        ri = dist(pos(:, i))
        step_scale = 3.7d-25 * (ri / scale_m)**1.5d0
        if (dot_product(vel(:, i), forces(:, i)) < 0.0d0) then
          damp = 0.0d0
        else
          damp = 0.85d0
        end if
        do d = 1, 3
          vel(d, i) = vel(d, i) * damp + forces(d, i) * step_scale
          pos(d, i) = pos(d, i) + max(-0.12d0 * ri, min(0.12d0 * ri, vel(d, i)))
        end do
      end do
    end do

    drop_and_relax_3d = eval_energy_ev(Z, N, pos)
  end function drop_and_relax_3d

end module electrostatic_atom

program main
  use electrostatic_atom
  implicit none
  character(len=32) :: arg1, arg2
  integer :: z, ne, nargs

  call random_seed()
  nargs = command_argument_count()
  if (nargs >= 1) then
    call get_command_argument(1, arg1)
    read(arg1, *) z
    ne = z
    if (nargs >= 2) then
      call get_command_argument(2, arg2)
      read(arg2, *) ne
    end if
    write(*, '(F12.4)') drop_and_relax_3d(z, ne)
  else
    do z = 1, 6
      write(*, '("Z=", I1, " (", I1, "e): ", F9.2, " eV")') z, z, drop_and_relax_3d(z, z)
    end do
  end if
end program main
