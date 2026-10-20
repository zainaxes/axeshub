import React from 'react';

interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number;
}

export const PolarisIconBase: React.FC<IconProps & { children: React.ReactNode }> = ({
  children,
  className = '',
  size = 20,
  ...props
}) => (
  <svg
    viewBox="0 0 20 20"
    width={size}
    height={size}
    fill="currentColor"
    focusable="false"
    aria-hidden="true"
    className={`inline-block shrink-0 ${className}`}
    {...props}
  >
    {children}
  </svg>
);

export const SearchIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" />
  </PolarisIconBase>
);

export const ChevronDownIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" />
  </PolarisIconBase>
);

export const ChevronRightIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" />
  </PolarisIconBase>
);

export const CalendarIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path d="M5 2a1 1 0 00-1 1v1H3a2 2 0 00-2 2v10a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm11 6H4v8h12V8z" />
  </PolarisIconBase>
);

export const FilterIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 01.707 1.707L13 9.414V14a1 1 0 01-.293.707l-2 2A1 1 0 019 16v-6.586L4.293 5.707A1 1 0 013 5z" />
  </PolarisIconBase>
);

export const DragHandleIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path d="M7 5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm0 5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm0 5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm6-10a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm0 5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zm0 5a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0z" />
  </PolarisIconBase>
);

export const DeleteIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M8 2a1 1 0 00-1 1v1H4a1 1 0 000 2h1v10a2 2 0 002 2h6a2 2 0 002-2V6h1a1 1 0 100-2h-3V3a1 1 0 00-1-1H8zm1 4a1 1 0 011 1v6a1 1 0 11-2 0V7a1 1 0 011-1zm3 0a1 1 0 011 1v6a1 1 0 11-2 0V7a1 1 0 011-1z" />
  </PolarisIconBase>
);

export const PlusIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
  </PolarisIconBase>
);

export const CheckIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
  </PolarisIconBase>
);

export const CloseIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
  </PolarisIconBase>
);

export const AlertCircleIcon: React.FC<IconProps> = (props) => (
  <PolarisIconBase {...props}>
    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm-1-9a1 1 0 112 0v3a1 1 0 11-2 0V9zm1 6a1.25 1.25 0 100-2.5 1.25 1.25 0 000 2.5z" />
  </PolarisIconBase>
);
