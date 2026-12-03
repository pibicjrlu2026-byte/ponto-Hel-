
import React, { useState, useRef, useEffect } from 'react';
import { MenuIcon, LogoIcon, SunIcon, MoonIcon, BuildingIcon, HandshakeIcon, XIcon, InfoIcon, CalculatorIcon } from './icons';

type Page = 'mapa' | 'perfil' | 'empresa' | 'login' | 'signup';
type Theme = 'light' | 'dark';
type UserType = 'user' | 'company' | null;

interface HeaderProps {
    page: Page;
    setPage: (page: Page) => void;
    theme: Theme;
    toggleTheme: () => void;
    isAuthenticated: boolean;
    userType: UserType;
    onLogout: () => void;
    onActivateDisguise?: () => void;
}

const Header: React.FC<HeaderProps> = ({ page, setPage, theme, toggleTheme, isAuthenticated, userType, onLogout, onActivateDisguise }) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isPartnersModalOpen, setIsPartnersModalOpen] = useState(false);
    
    // Base links available to all authenticated users
    let navLinks: { name: string; page: Page }[] = [
        { name: 'Mapa', page: 'mapa' },
    ];

    // Add company-specific links only if logged in as a company
    // Placed before Profile to be "next to" it in the menu order
    if (userType === 'company') {
        navLinks.push({ name: 'Minha Empresa', page: 'empresa' });
    }

    navLinks.push({ name: 'Perfil', page: 'perfil' });

    const handleNavClick = (pageName: Page) => {
        setPage(pageName);
        setIsMenuOpen(false);
    };

    const ThemeToggleButton = () => (
        <button
            onClick={toggleTheme}
            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-10 w-10"
        >
            <SunIcon className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <MoonIcon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
            <span className="sr-only">Toggle theme</span>
        </button>
    );

    return (
        <header className="sticky top-0 z-40 w-full border-b border-border/50 bg-background/80 backdrop-blur-lg">
            <div className="container flex h-16 items-center justify-between px-4 md:px-6 mx-auto">
                <div className="flex items-center space-x-4">
                    <button 
                        onClick={() => isAuthenticated && handleNavClick('mapa')} 
                        className={`flex items-center space-x-2 ${!isAuthenticated ? 'cursor-default' : ''}`}
                    >
                        <LogoIcon className="h-9 w-9 text-primary" />
                        <span className="font-bold font-headline text-lg">Ponto Helô</span>
                    </button>
                    {isAuthenticated && (
                        <div className="hidden md:flex">
                            <nav className="flex items-center space-x-4 lg:space-x-6">
                                {navLinks.map((link) => (
                                    <button key={link.name} onClick={() => handleNavClick(link.page)} className={`text-sm font-medium transition-colors hover:text-primary ${page === link.page ? 'text-primary' : 'text-muted-foreground'}`}>
                                        {link.name}
                                    </button>
                                ))}
                                <button onClick={() => setIsPartnersModalOpen(true)} className="flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary text-muted-foreground">
                                    <BuildingIcon className="h-4 w-4" />
                                    <span>Parceiros</span>
                                </button>
                            </nav>
                        </div>
                    )}
                </div>
                <div className="flex items-center space-x-2">
                    {isAuthenticated && userType === 'user' && onActivateDisguise && (
                        <button
                            type="button"
                            onClick={onActivateDisguise}
                            title="Ativar Modo Disfarce (Calculadora)"
                            aria-label="Ativar Modo Disfarce (Calculadora)"
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-accent hover:text-accent-foreground h-10 px-2 sm:px-3 gap-1.5 text-muted-foreground hover:text-foreground active:scale-95"
                        >
                            <CalculatorIcon className="h-5 w-5 text-primary" />
                            <span className="hidden sm:inline text-xs font-semibold">Disfarce</span>
                        </button>
                    )}

                    <ThemeToggleButton />

                    <div className="hidden md:flex items-center space-x-2">
                        {!isAuthenticated ? (
                            <>
                                <button 
                                    onClick={() => setPage('login')}
                                    className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2 ${page === 'login' ? 'bg-accent text-accent-foreground' : ''}`}
                                >
                                    Login
                                </button>
                                <button 
                                    onClick={() => setPage('signup')}
                                    className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
                                >
                                    Criar Conta
                                </button>
                            </>
                        ) : (
                            <button 
                                onClick={onLogout}
                                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                            >
                                Sair
                            </button>
                        )}
                    </div>

                    <div className="md:hidden flex items-center">
                        {isAuthenticated && (
                            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 w-10 ml-1" type="button">
                                <MenuIcon className="h-5 w-5" />
                                <span className="sr-only">Open menu</span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {isMenuOpen && isAuthenticated && (
                <div className="md:hidden border-t">
                    <nav className="flex flex-col items-start space-y-1 px-4 py-3">
                        {navLinks.map((link) => (
                            <button key={link.name} onClick={() => handleNavClick(link.page)} className={`block w-full text-left p-2 rounded-md text-sm font-medium transition-colors hover:text-primary ${page === link.page ? 'text-primary bg-accent' : 'text-muted-foreground'}`}>
                                {link.name}
                            </button>
                        ))}
                        <button 
                            onClick={() => {
                                setIsMenuOpen(false);
                                setIsPartnersModalOpen(true);
                            }}
                            className="flex w-full items-center gap-2 p-2 rounded-md text-sm font-medium transition-colors hover:bg-accent text-primary"
                        >
                            <BuildingIcon className="h-4 w-4" />
                            Empresas Patrocinadoras e Parceiras
                        </button>
                        {userType === 'user' && onActivateDisguise && (
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMenuOpen(false);
                                    onActivateDisguise();
                                }}
                                className="flex w-full items-center gap-2 p-2 rounded-md text-sm font-medium transition-colors hover:bg-accent text-foreground"
                            >
                                <CalculatorIcon className="h-4 w-4 text-primary" />
                                Modo Disfarce (Calculadora)
                            </button>
                        )}
                        <button onClick={onLogout} className="block w-full text-left p-2 rounded-md text-sm font-medium transition-colors text-destructive hover:bg-destructive/10">
                            Sair
                        </button>
                    </nav>
                </div>
            )}

            {/* Modal Empresas Patrocinadoras e Parceiras */}
            {isPartnersModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-background border border-border rounded-xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="flex items-center justify-between p-4 border-b border-border">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-md bg-primary/10 text-primary">
                                    <BuildingIcon className="h-5 w-5" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold font-headline">Empresas Patrocinadoras e Parceiras</h2>
                                    <p className="text-[11px] text-muted-foreground">Apoiadores do Ponto Helô</p>
                                </div>
                            </div>
                            <button 
                                onClick={() => setIsPartnersModalOpen(false)}
                                className="p-1 rounded-md text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                            >
                                <XIcon className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="p-6 text-center space-y-4">
                            <div className="mx-auto w-14 h-14 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                                <HandshakeIcon className="h-7 w-7 text-primary/70" />
                            </div>
                            <div className="space-y-1.5">
                                <h3 className="text-sm font-semibold text-foreground">Nenhuma empresa patrocinadora cadastrada</h3>
                                <p className="text-xs text-muted-foreground max-w-xs mx-auto leading-relaxed">
                                    No momento não temos empresas patrocinadoras ou parceiras cadastradas. Se você representa uma empresa e deseja apoiar nossa iniciativa comunitária, entre em contato conosco!
                                </p>
                            </div>
                            <div className="p-3 bg-muted/40 border border-border/80 rounded-md text-xs text-muted-foreground text-left flex items-start gap-2">
                                <InfoIcon className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                <span>
                                    Empresas de segurança e comércios locais poderão ser destacados aqui no futuro como apoiadores do projeto.
                                </span>
                            </div>
                        </div>

                        <div className="p-3 bg-muted/20 border-t border-border flex justify-end">
                            <button
                                onClick={() => setIsPartnersModalOpen(false)}
                                className="inline-flex items-center justify-center rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-8 px-4 py-1"
                            >
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </header>
    );
};

export default Header;
