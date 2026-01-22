
import React from 'react';
import { X, Loader2, ChevronDown, Check, AlertTriangle } from 'lucide-react';

// --- Types & Interfaces ---

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}

export interface SideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode; // Flexible title (string or complex component)
  actions?: React.ReactNode; // Top right buttons
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export interface StatsCardProps {
  icon: React.ElementType;
  label: string;
  value: string | number | React.ReactNode;
  colorTheme: 'blue' | 'orange' | 'green' | 'primary' | 'red' | 'purple';
  onClick?: () => void;
}

export interface FormFieldProps extends React.InputHTMLAttributes<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> {
  label: string;
  type?: 'text' | 'number' | 'date' | 'email' | 'password' | 'select' | 'textarea';
  options?: { value: string | number; label: string }[]; // For select type if not using children
  icon?: React.ReactNode; // Optional icon for the label
  children?: React.ReactNode; // For select options
}

export interface MultiSelectProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: string[];
  placeholder?: string;
  className?: string;
}

export interface ToastProps {
  message: string;
  type?: 'success' | 'error';
  onClose: () => void;
}

// --- Components ---

export const Toast: React.FC<ToastProps> = ({ message, type = 'success', onClose }) => {
  React.useEffect(() => {
    const timer = setTimeout(onClose, 2500);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed top-10 left-1/2 -translate-x-1/2 z-[200] animate-fade-in">
      <div className={`px-6 py-3 rounded-xl shadow-xl flex items-center gap-3 font-bold text-sm backdrop-blur-md border border-white/10 ${
        type === 'success' ? 'bg-gray-900 text-white' : 'bg-red-500 text-white'
      }`}>
        <div className={`rounded-full p-0.5 ${type === 'success' ? 'bg-green-500' : 'bg-white/20'}`}>
           {type === 'success' ? <Check size={12} strokeWidth={4} className="text-white" /> : <AlertTriangle size={12} strokeWidth={3} />}
        </div>
        {message}
      </div>
    </div>
  );
};

export const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, footer, maxWidth = 'max-w-lg' }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className={`bg-white w-full ${maxWidth} rounded-2xl p-6 shadow-2xl animate-scale-in flex flex-col max-h-[90vh]`}>
        <div className="flex justify-between items-center mb-6 shrink-0">
          <h3 className="text-xl font-black text-gray-900">{title}</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 transition-colors">
            <X size={20} />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto pr-2 no-scrollbar space-y-4">
          {children}
        </div>

        {footer && (
          <div className="mt-8 pt-4 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const SideDrawer: React.FC<SideDrawerProps> = ({ isOpen, onClose, title, actions, children, footer }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-2xl h-full bg-white shadow-2xl overflow-hidden animate-slide-in-right flex flex-col">
        <div className="p-6 border-b border-gray-50 flex justify-between items-center sticky top-0 bg-white z-10 shrink-0">
          <div className="text-xl font-black text-gray-900">{title}</div>
          <div className="flex gap-2">
            {actions}
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 transition-colors">
              <X size={24} />
            </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar">
          {children}
        </div>

        {footer && (
          <div className="p-6 pt-4 border-t border-gray-100 shrink-0 bg-white">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const StatsCard: React.FC<StatsCardProps> = ({ icon: Icon, label, value, colorTheme, onClick }) => {
  const themes = {
    blue: { bg: 'bg-blue-50', text: 'text-blue-600' },
    orange: { bg: 'bg-orange-50', text: 'text-orange-600' },
    green: { bg: 'bg-green-50', text: 'text-green-600' },
    primary: { bg: 'bg-primary/10', text: 'text-primary' },
    red: { bg: 'bg-red-50', text: 'text-red-600' },
    purple: { bg: 'bg-purple-50', text: 'text-purple-600' },
  };

  const theme = themes[colorTheme] || themes.blue;

  return (
    <div 
      onClick={onClick}
      className={`bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center gap-4 ${onClick ? 'cursor-pointer hover:shadow-md transition-all' : ''}`}
    >
      <div className={`size-12 rounded-lg ${theme.bg} ${theme.text} flex items-center justify-center shrink-0`}>
        <Icon size={24} />
      </div>
      <div>
        <p className="text-xs text-gray-400 font-bold mb-0.5">{label}</p>
        <p className="text-xl font-black text-gray-900 leading-none">{value}</p>
      </div>
    </div>
  );
};

export const FormField: React.FC<FormFieldProps> = ({ label, type = 'text', options, icon, children, className, ...props }) => {
  // Updated Styles: Increased padding, refined focus ring, bolder text
  const baseClasses = "w-full bg-gray-50 border border-transparent focus:border-primary/20 rounded-xl py-2.5 px-4 text-sm font-bold focus:ring-4 focus:ring-primary/10 outline-none transition-all placeholder:text-gray-400 text-gray-700";
  
  return (
    <div className={`space-y-1.5 ${className || ''}`}>
      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1">
        {icon}
        {label}
      </label>
      
      {type === 'select' ? (
        <select 
          className={`${baseClasses} cursor-pointer hover:bg-gray-100`} 
          {...(props as React.SelectHTMLAttributes<HTMLSelectElement>)}
        >
          {children}
          {options?.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      ) : type === 'textarea' ? (
        <textarea 
          className={`${baseClasses} min-h-[80px] resize-none`}
          {...(props as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      ) : (
        <input 
          type={type} 
          className={baseClasses}
          {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
        />
      )}
    </div>
  );
};

export const MultiSelect: React.FC<MultiSelectProps> = ({ 
  label, value, onChange, options, placeholder = "请选择...", className 
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOption = (option: string) => {
    const newValue = value.includes(option)
      ? value.filter(v => v !== option)
      : [...value, option];
    onChange(newValue);
  };

  const removeTag = (e: React.MouseEvent, option: string) => {
    e.stopPropagation();
    onChange(value.filter(v => v !== option));
  };

  return (
    <div className={`space-y-1.5 ${className || ''}`} ref={containerRef}>
      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1">
        {label}
      </label>
      <div className="relative">
        <div 
          onClick={() => setIsOpen(!isOpen)}
          className="w-full bg-gray-50 rounded-xl py-2 px-3 text-sm font-bold min-h-[46px] flex items-center justify-between cursor-pointer focus:ring-4 focus:ring-primary/10 transition-all border border-transparent hover:bg-gray-100"
        >
          <div className="flex flex-wrap gap-1.5 flex-1 overflow-hidden items-center">
            {value.length === 0 ? (
              <span className="text-gray-400 font-normal ml-1">{placeholder}</span>
            ) : (
              <>
                {value.slice(0, 3).map(item => (
                   <span key={item} className="bg-white text-primary px-2 py-0.5 rounded-md text-xs border border-gray-100 flex items-center gap-1 shadow-sm">
                      {item}
                      <span 
                        onClick={(e) => removeTag(e, item)}
                        className="hover:text-red-500 rounded-full p-0.5 cursor-pointer flex items-center justify-center"
                      >
                        <X size={10} strokeWidth={3} />
                      </span>
                   </span>
                ))}
                {value.length > 3 && (
                   <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded-md text-xs flex items-center shadow-sm">
                      +{value.length - 3}
                   </span>
                )}
              </>
            )}
          </div>
          <ChevronDown size={16} className={`text-gray-400 transition-transform duration-200 ml-2 shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
        </div>

        {isOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-100 max-h-60 overflow-y-auto z-50 p-1 animate-fade-in no-scrollbar">
            {options.map(option => {
               const isSelected = value.includes(option);
               return (
                  <div 
                    key={option}
                    onClick={() => toggleOption(option)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                       isSelected ? 'bg-primary/5 text-primary' : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <span>{option}</span>
                    {isSelected && <Check size={14} />}
                  </div>
               );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
