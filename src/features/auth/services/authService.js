import axiosInstance from '../../../axios/axios';

/**
 * Standardizes error message extraction across all auth endpoints and roles.
 */
const extractErrorMessage = (error, defaultFallback = 'Invalid username/email or password') => {
  if (!error.response) {
    if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error')) {
      return 'Unable to connect to the authentication server. Please ensure the backend is running and reachable.';
    }
    return error.message || defaultFallback;
  }

  const data = error.response.data;
  const status = error.response.status;

  if (status === 403) {
    return data?.message || data?.Message || 'Your account is inactive or access is forbidden. Please contact support.';
  }

  if (status === 423) {
    return data?.message || data?.Message || 'Your account is locked. Please contact support.';
  }

  // Check structured error responses
  if (data) {
    if (typeof data === 'string' && data.trim()) return data;
    if (data.message) return data.message;
    if (data.Message) return data.Message;
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      return data.errors.map(e => (typeof e === 'string' ? e : e.message || e.msg)).filter(Boolean).join(', ') || defaultFallback;
    }
    if (data.error) return typeof data.error === 'string' ? data.error : (data.error.message || defaultFallback);
    if (data.detail) return data.detail;
  }

  if (status === 401 || status === 400 || status === 404) {
    return data?.message || data?.Message || 'Invalid username/email or password. Please verify your credentials or register a new account.';
  }

  if (status >= 500) {
    return 'Authentication server encountered an error. Please verify the account exists or try again.';
  }

  return defaultFallback;
};

export const authService = {
  // 1. PRIMARY SINGLE LOGIN API: POST /auth/login (CareSphere HIMS 5 Nov 2026 Specification)
  // Handles all roles (SuperAdmin, Admin, Doctor, Pharmacist, Patient, Staff) with automatic role detection
  // login: async (usernameOrEmail, password, role) => {
  //   const cleanUsernameOrEmail = (usernameOrEmail || '').trim();

  //   if (!cleanUsernameOrEmail) {
  //     throw new Error('Username or email is required.');
  //   }
  //   if (!password || password.length < 6) {
  //     throw new Error('Password must be at least 6 characters.');
  //   }

  //   try {
  //     const response = await axiosInstance.post(
  //       '/auth/login',
  //       {
  //         usernameOrEmail: cleanUsernameOrEmail,
  //         password,
  //       },
  //       { skipAuth: true }
  //     );

  //     const body = response.data;
  //     const data = body?.data || {};
  //     const statusCode = data?.StatusCode ?? body?.StatusCode ?? (body?.success ? 200 : 401);
  //     const message = data?.Message || body?.Message || body?.message || 'Login failed.';

  //     // Read data.StatusCode, not the HTTP status (per Section 3 of PDF)
  //     if (statusCode !== 200) {
  //       throw new Error(message);
  //     }

  //     const token = data.token || body.token;
  //     if (!token) {
  //       throw new Error('Authentication succeeded but no token was provided.');
  //     }

  //     const rawRoleName = data.RoleName || data.roleName || data.role || role || '';
  //     let resolvedRole = rawRoleName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  //     if (resolvedRole === 'superadmin' || resolvedRole === 'super_admin') {
  //       resolvedRole = 'super_admin';
  //     } else if (resolvedRole === 'admin') {
  //       resolvedRole = 'admin';
  //     } else if (resolvedRole === 'doctor') {
  //       resolvedRole = 'doctor';
  //     } else if (resolvedRole === 'pharmacist') {
  //       resolvedRole = 'pharmacist';
  //     } else if (resolvedRole === 'patient') {
  //       resolvedRole = 'patient';
  //     } else if (resolvedRole === 'staff') {
  //       resolvedRole = 'staff';
  //     }

  //     let userId = data.UserId || data.userId || data.id;
  //     if (!userId && token) {
  //       try {
  //         const payload = JSON.parse(atob(token.split('.')[1]));
  //         userId = payload.sub || payload.id || payload.userId;
  //       } catch {}
  //     }

  //     const user = {
  //       username: data.Username || cleanUsernameOrEmail,
  //       email: data.Email,
  //       role: resolvedRole,
  //       roleName: rawRoleName || (resolvedRole === 'super_admin' ? 'SuperAdmin' : resolvedRole),
  //       userId: userId ? String(userId) : null,
  //     };

  //     return {
  //       user,
  //       token,
  //       role: resolvedRole,
  //       roleName: rawRoleName,
  //       message,
  //     };
  //   } catch (error) {
  //     // If error is from data.StatusCode !== 200, rethrow it directly
  //     if (error.response?.data?.data?.StatusCode && error.response?.data?.data?.StatusCode !== 200) {
  //       throw new Error(error.response.data.data.Message || 'Invalid username/email or password.');
  //     }
  //     if (error.response?.status === 422) {
  //       const valErrors = error.response.data?.errors;
  //       if (Array.isArray(valErrors) && valErrors.length > 0) {
  //         throw new Error(valErrors.map((e) => e.message).filter(Boolean).join(', '));
  //       }
  //       throw new Error(error.response.data?.message || 'Validation failed. Check your inputs.');
  //     }

  //     // If /auth/login returned HTTP 404 (endpoint not deployed yet), fall back to legacy endpoints
  //     if (error.response?.status === 404) {
  //       console.warn('POST /auth/login returned 404, falling back to legacy login endpoints...');
  //       return await authService.legacyLogin(cleanUsernameOrEmail, password, role);
  //     }

  //     throw new Error(extractErrorMessage(error, 'Invalid username/email or password.'));
  //   }
  // },


  login: async (usernameOrEmail, password, role) => {
    const cleanUsernameOrEmail = (usernameOrEmail || '').trim();

    if (!cleanUsernameOrEmail) {
      throw new Error('Username or email is required.');
    }

    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    // API endpoint based on selected role
    const roleEndpoints = {
      patient: '/patient-auth/login',
      doctor: '/doctor-auth/login',
      pharmacist: '/pharmacist-auth/login',
      staff: '/auth/login',
    };

    const selectedRole = String(role || '').toLowerCase();



    const endpoint = selectedRole
      ? roleEndpoints[selectedRole]
      : '/auth/login';

    if (!endpoint) {
      throw new Error('Invalid login role selected.');
    }
    try {
      console.log('Selected Role:', selectedRole);
      console.log('Login API:', endpoint);

      const response = await axiosInstance.post(
        endpoint,
        {
          usernameOrEmail: cleanUsernameOrEmail,
          password,
        },
        { skipAuth: true }
      );

      const body = response.data || {};
      const data = body.data || body;

      // Extract backend status code
      const statusCode =
        data.StatusCode ??
        data.statusCode ??
        body.StatusCode ??
        body.statusCode;

      const message =
        data.Message ||
        data.message ||
        body.Message ||
        body.message;

      // Handle backend authentication errors.
      // Some successful responses do not include StatusCode.
      const token =
        data.token ||
        data.accessToken ||
        body.token ||
        body.accessToken;

      const isSuccess =
        Number(statusCode) === 200 ||
        (statusCode == null && (body.success === true || !!token));

      if (!isSuccess) {
        const errorMessages = {
          401: 'Incorrect username/email or password.',
          403: 'You do not have permission to access this portal.',
          404: 'User not found.',
          423: 'Your account is locked. Please contact support.',
        };

        throw new Error(
          message ||
          errorMessages[statusCode] ||
          'Login failed.'
        );
      }

      if (!token) {
        throw new Error('Authentication token was not returned.');
      }

      // Extract account information
      const account =
        data.user ||
        data.User ||
        data.patient ||
        data.doctor ||
        data.pharmacist ||
        data.staff ||
        data;

      // Get role from backend response
      const rawRole =
        account.RoleName ||
        account.roleName ||
        account.role ||
        data.RoleName ||
        data.roleName ||
        data.role ||
        body.RoleName ||
        body.role ||
        (selectedRole !== 'staff' ? selectedRole : null);

      if (!rawRole) {
        throw new Error('User role was not returned by the server.');
      }

      // Normalize role
      let resolvedRole = String(rawRole)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');

      if (resolvedRole === 'superadmin') {
        resolvedRole = 'super_admin';
      }

      // Extract user ID
      let userId =
        account.UserId ||
        account.userId ||
        account.id ||
        null;

      if (!userId) {
        try {
          const payload = JSON.parse(
            atob(token.split('.')[1])
          );

          userId =
            payload.sub ||
            payload.id ||
            payload.userId;
        } catch (error) {
          console.warn('Unable to extract user ID from token');
        }
      }

      const user = {
        ...account,
        username:
          account.Username ||
          account.username ||
          cleanUsernameOrEmail,

        email:
          account.Email ||
          account.email,

        role: resolvedRole,

        roleName: rawRole,

        userId: userId ? String(userId) : null,
      };

      return {
        user,
        token,
        role: resolvedRole,
        roleName: rawRole,
        refreshToken:
          data.refreshToken ||
          body.refreshToken,
        message: message || 'Login successful.',
      };

    } catch (error) {
      console.error('Authentication API error:', error);

      if (error.response) {
        throw new Error(
          extractErrorMessage(error, 'Login failed.')
        );
      }

      throw error;
    }
  },


  // Legacy fallback router: tries selected role, then probes superadmin / admin if needed
  legacyLogin: async (cleanUsernameOrEmail, password, role) => {
    try {
      return await authService.executeLegacyRole(cleanUsernameOrEmail, password, role);
    } catch (roleErr) {
      if (role !== 'admin' && role !== 'super_admin') {
        try {
          return await authService.executeLegacyRole(cleanUsernameOrEmail, password, 'super_admin');
        } catch {
          try {
            return await authService.executeLegacyRole(cleanUsernameOrEmail, password, 'admin');
          } catch {
            throw roleErr;
          }
        }
      }
      throw roleErr;
    }
  },

  executeLegacyRole: async (usernameOrEmail, password, role) => {
    const cleanUsernameOrEmail = (usernameOrEmail || '').trim();

    // 1. SUPER ADMIN LOGIN
    if (role === 'super_admin') {
      try {
        const response = await axiosInstance.post('/api/v1/auth/superadmin-login', {
          usernameOrEmail: cleanUsernameOrEmail,
          password,
        });

        const json = response.data;
        const statusCode = json.data?.StatusCode ?? json.data?.statusCode ?? json.statusCode;
        const token = json.data?.token || json.data?.accessToken || json.token;

        // Check data.StatusCode (200 = success, 401 = wrong password, 403 = inactive / not a Super Admin, 404 = account not found, 423 = locked)
        if (statusCode === 200 && token) {
          let userId = json.data.UserId || json.data.id;

          if (!userId && token) {
            try {
              const payload = JSON.parse(atob(token.split('.')[1]));
              userId = payload.sub || payload.id || payload.userId;
            } catch { }
          }

          return {
            user: {
              username: json.data.Username || cleanUsernameOrEmail,
              email: json.data.Email,
              role,
              roleName: json.data.RoleName || 'SuperAdmin',
              userId: userId ? String(userId) : null,
            },
            token,
            role: 'super_admin',
            roleName: json.data.RoleName || 'SuperAdmin',
            message: json.data.Message || json.message || 'Login successful',
          };
        }

        // Handle specific status codes when HTTP response is 200
        let errorMessage = json.data?.Message || json.message;
        if (statusCode === 401) {
          errorMessage = errorMessage || 'Incorrect password';
        } else if (statusCode === 403) {
          errorMessage = errorMessage || 'Inactive account or not a Super Admin';
        } else if (statusCode === 404) {
          errorMessage = errorMessage || 'Account not found';
        } else if (statusCode === 423) {
          errorMessage = errorMessage || 'Locked account';
        }

        throw new Error(
          errorMessage ||
          'Superadmin login failed'
        );
      } catch (error) {
        throw new Error(extractErrorMessage(error, 'Superadmin login failed'));
      }
    }

    // 2. ADMIN LOGIN
    else if (role === 'admin') {
      try {
        let response;
        const body = { usernameOrEmail: cleanUsernameOrEmail, password };

        // New route (Admin GET APIs guide, 4 Nov 2026); older servers only have /auth/admin-login
        try {
          response = await axiosInstance.post('/admin-auth/login', body, { skipAuth: true });
        } catch (postErr) {
          if (postErr.response?.status === 404) {
            response = await axiosInstance.post('/auth/admin-login', body, { skipAuth: true });
          } else {
            throw postErr;
          }
        }

        const json = response.data;
        // New route nests the account under data.user; the old one puts it on data
        const account = json.data?.user || json.data || {};

        const statusCode =
          json.data?.StatusCode ??
          json.StatusCode ??
          (json.success ? 200 : 401);
        const token = json.data?.token || json.data?.accessToken || json.token;

        // const token = json.data?.token || json.token;

        if (statusCode === 200 && token) {
          let adminUserId = account.UserId || account.id;

          if (!adminUserId && token) {
            try {
              const payload = JSON.parse(atob(token.split('.')[1]));
              adminUserId = payload.sub || payload.id || payload.userId;
            } catch { }
          }

          return {
            user: {
              username:
                account.Username ||
                json.Username ||
                cleanUsernameOrEmail,
              email: account.Email || json.Email,
              roleName:
                account.RoleName ||
                json.RoleName ||
                'Admin',
              role,
              userId: adminUserId ? String(adminUserId) : null,
            },
            token,
            role: 'admin',
            roleName: json.data?.RoleName || json.RoleName || 'Admin',
            message: json.data?.Message || json.message || account.Message,
          };
        }

        throw new Error(
          account.Message ||
          json.Message ||
          json.message ||
          'Invalid username/email or password'
        );
      } catch (error) {
        throw new Error(extractErrorMessage(error, 'Invalid username/email or password'));
      }
    }

    // 3. STAFF LOGIN
    else if (role === 'staff') {
      try {
        const response = await axiosInstance.post('/api/v1/auth/staff-login', {
          usernameOrEmail: cleanUsernameOrEmail,
          password,
        });

        const json = response.data;
        const token = json.data?.accessToken || json.data?.token || json.accessToken || json.token;

        if (token) {
          return {
            user: { ...(json.data?.staff || json.data?.user || json.data || {}), role },
            token,
            role: 'staff',
            roleName: 'Staff',
            refreshToken: json.data?.refreshToken || json.refreshToken,
            message: json.message || json.data?.Message,
          };
        }

        throw new Error(
          json.data?.Message ||
          json.message ||
          'Invalid username/email or password'
        );
      } catch (error) {
        throw new Error(extractErrorMessage(error, 'Invalid username/email or password'));
      }
    }

    // 4. PHARMACIST LOGIN
    else if (role === 'pharmacist') {
      try {
        const response = await axiosInstance.post('/api/v1/pharmacist-auth/login', {
          usernameOrEmail: cleanUsernameOrEmail,
          password,
        });

        const json = response.data;
        const token = json.data?.token || json.data?.accessToken || json.token || json.accessToken;
        const rawUser = json.data?.user || json.data?.pharmacist || json.data;

        if (token) {
          return {
            user: { ...(rawUser || {}), role },
            token,
            role: 'pharmacist',
            roleName: 'Pharmacist',
            refreshToken: json.data?.refreshToken,
            message:
              rawUser?.Message ||
              json.message ||
              'Signed in successfully.',
          };
        }

        throw new Error(
          rawUser?.Message ||
          json.message ||
          'Invalid username/email or password'
        );
      } catch (error) {
        const status = error.response?.status;
        const body = error.response?.data;

        const serverMessage =
          body?.message ||
          body?.Message;

        if (!error.response && error.request) {
          throw new Error(
            "Can't reach the backend server. Check your network connection and try again."
          );
        }

        if (status === 401) {
          throw new Error(
            serverMessage ||
            'Invalid username/email or password (HTTP 401).'
          );
        }

        if (status === 403) {
          throw new Error(
            serverMessage ||
            'Your pharmacist account is inactive or lacks access (HTTP 403). Please contact the Super Admin.'
          );
        }

        if (status === 423) {
          throw new Error(
            serverMessage ||
            'Your pharmacist account is locked (HTTP 423). Please contact the Super Admin.'
          );
        }

        if (status === 422) {
          const validationMessage = Array.isArray(body?.errors)
            ? body.errors
              .map((e) => e.message)
              .filter(Boolean)
              .join(' ')
            : '';

          throw new Error(
            validationMessage ||
            serverMessage ||
            'Validation failed (HTTP 422). Please check your username and password.'
          );
        }

        if (status >= 500) {
          throw new Error(
            'Internal server error (HTTP 500). Please try again later.'
          );
        }

        throw new Error(
          serverMessage ||
          error.message ||
          'Pharmacist login failed.'
        );
      }
    }

    // 5. DOCTOR LOGIN
    else if (role === 'doctor') {
      try {
        let response;
        try {
          response = await axiosInstance.post(
            '/doctor-auth/login',
            {
              usernameOrEmail: cleanUsernameOrEmail,
              password,
            },
            { skipAuth: true }
          );
        } catch (postErr) {
          if (postErr.response?.status === 404) {
            response = await axiosInstance.post('/api/v1/doctor-auth/login', {
              usernameOrEmail: cleanUsernameOrEmail,
              password,
            });
          } else {
            throw postErr;
          }
        }

        const json = response.data;
        const token =
          json.data?.token ||
          json.data?.accessToken ||
          json.token;

        const rawUser =
          json.data?.user ||
          json.data?.doctor ||
          json.data;

        if (
          (json.success || rawUser?.StatusCode === 200 || response.status === 200) &&
          token
        ) {
          const doctorId = rawUser?.DoctorId ?? rawUser?.doctorId ?? null;
          const userId = rawUser?.UserId ?? rawUser?.userId ?? rawUser?.id ?? null;

          const doctorUser = {
            ...rawUser,
            role,
            roleName: rawUser?.RoleName || 'Doctor',
            doctorId: doctorId ? String(doctorId) : null,
            DoctorId: doctorId ? String(doctorId) : null,
            userId: userId ? String(userId) : null,
            UserId: userId ? String(userId) : null,
          };

          sessionStorage.setItem('doctorToken', token);
          sessionStorage.setItem('authToken', token);
          sessionStorage.setItem('doctorUser', JSON.stringify(doctorUser));

          return {
            user: doctorUser,
            token,
            role: 'doctor',
            roleName: rawUser?.RoleName || 'Doctor',
            refreshToken: json.data?.refreshToken,
            message: rawUser?.Message || json.message || 'Signed in successfully.',
          };
        }

        throw new Error(
          rawUser?.Message ||
          json.message ||
          'Invalid username/email or password'
        );
      } catch (error) {
        const status = error.response?.status;
        const body = error.response?.data;

        const serverMessage =
          body?.message ||
          body?.Message;

        if (!error.response && error.request) {
          throw new Error(
            "Can't reach the backend server. Check your network connection and try again."
          );
        }

        if (status === 401) {
          throw new Error(
            serverMessage ||
            'Invalid username/email or password (HTTP 401).'
          );
        }

        if (status === 403) {
          throw new Error(
            serverMessage ||
            'Your doctor account is inactive or lacks access (HTTP 403). Please contact the Super Admin.'
          );
        }

        if (status === 423) {
          throw new Error(
            serverMessage ||
            'Your doctor account is locked (HTTP 423). Please contact the Super Admin.'
          );
        }

        if (status === 422) {
          const validationMessage = Array.isArray(body?.errors)
            ? body.errors
              .map((e) => e.message)
              .filter(Boolean)
              .join(' ')
            : '';

          throw new Error(
            validationMessage ||
            serverMessage ||
            'Validation failed (HTTP 422). Please check your username and password.'
          );
        }

        if (status >= 500) {
          throw new Error(
            'Internal server error (HTTP 500). Please try again later.'
          );
        }

        throw new Error(
          serverMessage ||
          error.message ||
          'Doctor login failed.'
        );
      }
    }

    // 6. PATIENT LOGIN
    else if (role === 'patient') {
      try {
        const response = await axiosInstance.post('/api/v1/patient-auth/login', {
          usernameOrEmail: cleanUsernameOrEmail,
          password,
        }, { skipAuth: true });

        const json = response.data;
        const token = json.data?.token || json.data?.accessToken || json.token || json.accessToken;
        const rawUser =
          json.data?.user ||
          json.data?.patient ||
          (json.data && !json.data.token ? json.data : null) ||
          json.user ||
          { username: cleanUsernameOrEmail };

        if (token) {
          return {
            user: { ...rawUser, role },
            token,
            role: 'patient',
            roleName: 'Patient',
            refreshToken: json.data?.refreshToken || json.refreshToken,
            message: rawUser?.Message || json.message || 'Login successful',
          };
        }

        throw new Error(
          rawUser?.Message ||
          json.message ||
          'Invalid username/email or password'
        );
      } catch (error) {
        throw new Error(extractErrorMessage(error, 'Invalid username/email or password'));
      }
    }

    // 7. FALLBACK FOR UNKNOWN ROLES
    else {
      throw new Error('Invalid role selected');
    }
  },
};

export default authService;
