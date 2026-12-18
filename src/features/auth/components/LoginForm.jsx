import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import RoleSelector from './RoleSelector';
import { Link } from 'react-router-dom';

const LoginForm = ({ onSubmit, isLoading, onRoleChange }) => {
 const [role, setRole] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleRoleChange = (newRole) => {
    if (newRole !== role) {
      setRole(newRole);
      setEmail('');
      setPassword('');
      setShowPassword(false);
      if (onRoleChange) {
        onRoleChange(newRole);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ email, password, role });
  };

  return (
    // Reduced container padding from p-8 to p-7
    <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto bg-white p-7 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100">

      {/* Reduced bottom margin from mb-6 to mb-5 */}
      <div className="mb-5 border-b border-gray-100 pb-4 flex justify-between items-center">
        <h2 className="text-xl font-extrabold text-gray-900 tracking-tight uppercase">
          Portal Access
        </h2>
        <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-3 py-1 rounded-full flex items-center gap-1">
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
          Encrypted 256-Bit SSL
        </span>
      </div>

      {/* Reduced bottom margin from mb-6 to mb-5 */}
      <div className="mb-5">
        <RoleSelector selectedRole={role} onRoleChange={handleRoleChange} />
      </div>

      {/* Reduced gap from gap-5 to gap-4 and bottom margin to mb-6 */}
      <div className="grid grid-cols-1 gap-4 mb-6">
        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
            Username or Email *
          </label>
          <input
            type="text"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            // Reduced padding y from py-3 to py-2.5
            className="w-full px-4 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-transparent transition-all text-gray-900 placeholder:text-gray-400"
            placeholder="Enter your username or registered email"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
            Password *
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              // Reduced padding y from py-3 to py-2.5; pr-11 to prevent text under toggle icon
              className="w-full pl-4 pr-11 py-2.5 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:border-transparent transition-all text-gray-900 placeholder:text-gray-400"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 focus:outline-none transition-colors cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4 text-gray-500" />
              ) : (
                <Eye className="w-4 h-4 text-gray-400" />
              )}
            </button>
          </div>
        </div>

        <div className="flex justify-end -mt-2">
          <Link
            to="/portal/patient"
            id="forgot-password-link"
            data-testid="forgot-password-link"
            className="text-xs text-teal-700 hover:text-teal-800 font-semibold cursor-pointer"
          >
            Forgot Password?
          </Link>
        </div>
      </div>

      <button
        type="submit"
        disabled={isLoading}
        // Reduced padding y from py-4 to py-3.5
        className="w-full bg-teal-700 hover:bg-teal-800 text-white font-bold py-3.5 px-6 rounded-full transition-colors flex justify-center items-center gap-2 uppercase tracking-wide text-sm disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
      >
        {isLoading ? 'Authenticating...' : 'Secure Login'}
        {!isLoading && (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
        )}
      </button>
    </form>
  );
};

export default LoginForm;
