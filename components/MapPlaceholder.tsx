import React, { useEffect, useRef, useState } from 'react';
import { Map, TileLayer, LayerGroup, Marker, Popup, divIcon } from 'leaflet';
import { PartnerCompany } from '../types';
import { MapPinIcon, ShieldCheckIcon, AlertTriangleIcon } from './icons';

type Theme = 'light' | 'dark';

interface InteractiveMapProps {
    partners: PartnerCompany[];
    theme: Theme;
}

const InteractiveMap: React.FC<InteractiveMapProps> = ({ theme, partners }) => {
  const mapRef = useRef<Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const tileLayerRef = useRef<TileLayer | null>(null);
  const partnersLayerRef = useRef<LayerGroup | null>(null);

  const [isFollowing, setIsFollowing] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  
  const isFollowingRef = useRef(isFollowing);
  const watchIdRef = useRef<number | null>(null);
  const userMarkerRef = useRef<Marker | null>(null);

  useEffect(() => {
      isFollowingRef.current = isFollowing;
  }, [isFollowing]);

  useEffect(() => {
    if (mapContainerRef.current && !mapRef.current) {
        // Inicializa o mapa centralizado em Maceió (Santos Dumont)
        const map = new Map(mapContainerRef.current).setView([-9.5567, -35.7885], 14);
        mapRef.current = map;
        
        const url = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
        const attribution = '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
        tileLayerRef.current = new TileLayer(url, { 
             maxZoom: 19, 
             attribution 
         }).addTo(map);
         
        partnersLayerRef.current = new LayerGroup().addTo(map);

        const disableFollow = () => {
            if (isFollowingRef.current) {
                setIsFollowing(false);
            }
        };

        map.on('dragstart', disableFollow);
        map.on('zoomstart', disableFollow);

        if ('geolocation' in navigator) {
            watchIdRef.current = navigator.geolocation.watchPosition(
                (position) => {
                    setLocationError(null);
                    const latlng: [number, number] = [position.coords.latitude, position.coords.longitude];
                    
                    if (!userMarkerRef.current) {
                        const icon = divIcon({
                            html: `
                              <div style="background-color: #3b82f6; width: 18px; height: 18px; border-radius: 50%; box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.3), 0 2px 4px rgba(0,0,0,0.3); border: 2px solid white;">
                              </div>
                            `,
                            className: '',
                            iconSize: [18, 18],
                            iconAnchor: [9, 9],
                        });
                        userMarkerRef.current = new Marker(latlng, { icon, zIndexOffset: 1000 }).addTo(map);
                    } else {
                        userMarkerRef.current.setLatLng(latlng);
                    }

                    if (isFollowingRef.current) {
                        map.panTo(latlng, { animate: true });
                    }
                },
                (error) => {
                    console.warn("Map geolocation error:", error);
                    setLocationError("Não foi possível obter sua localização");
                },
                { enableHighAccuracy: true, maximumAge: 0 }
            );
        } else {
            setLocationError("Geolocalização não suportada pelo navegador");
        }

        const handleResize = () => {
            if (mapRef.current) {
                mapRef.current.invalidateSize();
            }
        };
        window.addEventListener('resize', handleResize);
        const timer = setTimeout(() => {
            if (mapRef.current) {
                mapRef.current.invalidateSize();
            }
        }, 200);

        return () => {
            window.removeEventListener('resize', handleResize);
            clearTimeout(timer);
            if (watchIdRef.current !== null && 'geolocation' in navigator) {
                navigator.geolocation.clearWatch(watchIdRef.current);
            }
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }
  }, []);

  useEffect(() => {
    if (!tileLayerRef.current || !mapRef.current) return;
    
    // Lógica para manter o modo noturno ou usar o OSM padrão atualizado
    const url = theme === 'dark'
          ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
          : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
         
    const attribution = theme === 'dark'
        ? '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
        : '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
        
    tileLayerRef.current.setUrl(url);
    if (mapRef.current.attributionControl) {
      mapRef.current.attributionControl.setPrefix(attribution);
    }
  }, [theme]);


  useEffect(() => {
    if (!partnersLayerRef.current) return;
    partnersLayerRef.current.clearLayers();
    partners.forEach(partner => {
      const icon = divIcon({
        html: `
          <div style="background-color: hsl(var(--safe, 142 71% 45%)); width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 4px rgba(0,0,0,0.3); border: 2px solid white;">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
            </svg>
          </div>
        `,
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16]
      });

      const marker = new Marker([partner.lat, partner.lng], { icon });
      marker.bindPopup(`
        <div style="font-family: inherit; color: hsl(var(--card-foreground));">
            <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
                <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background-color: hsl(var(--safe, 142 71% 45%));"></span>
                <span style="font-size: 11px; font-weight: 600; color: hsl(var(--safe, 142 71% 45%)); text-transform: uppercase; letter-spacing: 0.5px;">Ponto Seguro</span>
            </div>
            <h3 style="margin: 0 0 4px 0; font-weight: bold; font-size: 14px; color: hsl(var(--foreground));">${partner.name}</h3>
            <p style="margin: 0; font-size: 12px; color: hsl(var(--muted-foreground)); line-height: 1.4;">${partner.address || 'Endereço não disponível'}</p>
            ${partner.phone ? `<p style="margin: 4px 0 0 0; font-size: 11px; color: hsl(var(--muted-foreground));">📞 ${partner.phone}</p>` : ''}
        </div>
      `);
      marker.addTo(partnersLayerRef.current!);
    });
  }, [partners]);

  const handleRecenter = () => {
      setIsFollowing(true);
      if (userMarkerRef.current && mapRef.current) {
          mapRef.current.panTo(userMarkerRef.current.getLatLng(), { animate: true });
      } else if (!userMarkerRef.current) {
          if ('geolocation' in navigator) {
              navigator.geolocation.getCurrentPosition((position) => {
                 const latlng: [number, number] = [position.coords.latitude, position.coords.longitude];
                 if (mapRef.current) {
                     mapRef.current.panTo(latlng, { animate: true });
                 }
              });
          }
      }
  };

  const handleZoomIn = () => {
      if (mapRef.current) {
          mapRef.current.zoomIn();
      }
  };

  const handleZoomOut = () => {
      if (mapRef.current) {
          mapRef.current.zoomOut();
      }
  };

  return (
    <div className="relative z-0 rounded-3xl border bg-card text-card-foreground shadow-xl shadow-primary/5 h-[320px] sm:h-[420px] md:h-[580px] lg:h-[700px] overflow-hidden group">
      {locationError && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[1000] bg-destructive text-destructive-foreground px-3 py-1.5 sm:px-4 sm:py-2 rounded-full shadow-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap max-w-[90%] truncate text-center">
               {locationError}
          </div>
      )}
      <div id="map" ref={mapContainerRef} className="h-full w-full"></div>
      
      {/* Legenda do Mapa */}
      <div className="absolute bottom-3 left-3 sm:bottom-6 sm:left-6 z-[1000] bg-card/90 dark:bg-card/90 backdrop-blur-md rounded-xl sm:rounded-2xl border border-border shadow-xl p-2.5 sm:p-4 text-xs sm:text-sm pointer-events-auto">
          <h4 className="font-bold font-headline mb-1.5 sm:mb-3 text-[11px] sm:text-sm text-foreground">Legenda</h4>
          <ul className="space-y-1.5 sm:space-y-2.5">
              <li className="flex items-center gap-2 sm:gap-3">
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-safe border-2 border-white shadow-sm flex items-center justify-center shrink-0">
                      <ShieldCheckIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-white" />
                  </div>
                  <span className="text-muted-foreground text-[11px] sm:text-xs font-medium">Ponto Seguro (Parceiro)</span>
              </li>
          </ul>
      </div>

      {/* Controles do Mapa: Zoom e Centralizar */}
      <div className="absolute bottom-3 right-3 sm:bottom-6 sm:right-6 z-[1000] flex flex-col gap-2 pointer-events-auto">
          <div className="flex flex-col bg-card/90 dark:bg-card/90 backdrop-blur-md rounded-2xl border border-border shadow-xl overflow-hidden">
              <button
                  type="button"
                  onClick={handleZoomIn}
                  className="p-2 sm:p-2.5 text-foreground hover:bg-muted active:bg-muted/80 transition-colors flex items-center justify-center border-b border-border/60"
                  title="Aumentar zoom"
                  aria-label="Aumentar zoom"
              >
                  <span className="text-base sm:text-lg font-bold leading-none select-none">+</span>
              </button>
              <button
                  type="button"
                  onClick={handleZoomOut}
                  className="p-2 sm:p-2.5 text-foreground hover:bg-muted active:bg-muted/80 transition-colors flex items-center justify-center"
                  title="Diminuir zoom"
                  aria-label="Diminuir zoom"
              >
                  <span className="text-base sm:text-lg font-bold leading-none select-none">−</span>
              </button>
          </div>

          <button 
              type="button"
              onClick={handleRecenter}
              className={`p-2.5 sm:p-3.5 rounded-2xl shadow-xl transition-all hover:scale-105 active:scale-95 flex items-center justify-center ${isFollowing ? 'bg-primary text-primary-foreground' : 'bg-card/90 dark:bg-card/90 text-foreground border border-border hover:bg-muted'}`}
              title="Centralizar na minha localização"
              aria-label="Centralizar na minha localização"
          >
              <MapPinIcon className="w-5 h-5 sm:w-5 sm:h-5" />
          </button>
      </div>
    </div>
  );
};

export default InteractiveMap;
