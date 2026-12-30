/** The SpendWise mark: an S between two coins, for money moving between currencies. Matches index.html and the icons. */
export const Logo = ({ size = 30 }: { size?: number }) => (
  <svg className="logo" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
    <path className="logo-s" d="M43 21C40.5 17 36.5 15 31.5 15C24.5 15 20 18.8 20 23.5C20 29 25.5 30.4 32 32C38.5 33.6 44 35.2 44 40.6C44 45.4 39.5 49 32.5 49C27.5 49 23.5 47 21 43" />
    <circle cx="49" cy="15" r="5" />
    <circle cx="15" cy="49" r="5" />
  </svg>
);
